// Crossing case engine — pure functions, no DOM, no network.
// Input: a profile (answers). Output: a structured case analysis.
// Keep this file free of browser APIs so it runs in Node tests.

import { COUNTRIES, byCode, hasFreeMovementIn, FREE_MOVEMENT, LANGUAGES } from "./data/countries.js";
import * as DNV from "./data/route-es-dnv.js";

export const ENGINE_VERSION = "1.0.0";

const fmtEUR = (n) => "€" + Math.round(n).toLocaleString("en-GB");
const fmtDay = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const REGION = (() => { try { return new Intl.DisplayNames(["en"], { type: "region" }); } catch { return null; } })();
const countryName = (code) => { try { return (code && REGION ? REGION.of(code) : code) || code; } catch { return String(code); } };

export function familyCount(p) {
  return (p.partner ? 1 : 0) + (p.children | 0) + (p.parents | 0);
}

export function isFreeMovementCitizen(p) {
  return (p.citizenships || []).some((c) => FREE_MOVEMENT.has(c));
}

/* ---------------------------------------------------------------- */
/* 1. Legal access per destination                                  */
/* ---------------------------------------------------------------- */

export function accessFor(code, p, dnv) {
  const cits = p.citizenships || [];
  if (cits.includes(code)) {
    return { kind: "citizen", rank: 0, label: "You are a citizen", note: "You can live and work here without a permit." };
  }
  if (isFreeMovementCitizen(p) && hasFreeMovementIn(code)) {
    return {
      kind: "free_movement", rank: 1, label: "EU free movement",
      note: "As an EU/EEA/Swiss citizen you can live here without a visa. Stays over 3 months require work, self-employment or sufficient resources and health insurance, and usually local registration.",
      source: DNV.SOURCES.euFreeMovement,
    };
  }
  if (code === "ES" && dnv) {
    const map = {
      likely: { rank: 2, label: "Verified route: you appear to qualify" },
      possible: { rank: 3, label: "Verified route: may qualify — information missing" },
      not_eligible: { rank: 6, label: "Verified route: requirements not met" },
      not_applicable: { rank: 6, label: "No verified route for your situation" },
    };
    const m = map[dnv.status];
    return { kind: "route", routeId: DNV.ROUTE.id, status: dnv.status, rank: m.rank, label: m.label, note: dnv.headline };
  }
  const c = byCode[code];
  return {
    kind: "unverified", rank: 5, label: "Routes not yet verified by Crossing",
    note: "Legal routes may exist, but we have not verified them. Do not rely on this platform for this country yet.",
    portal: c && c.portal,
  };
}

/* ---------------------------------------------------------------- */
/* 2. Fit (attractiveness) per destination — transparent points     */
/* ---------------------------------------------------------------- */

const CLIMATE_OK = {
  warm: ["warm", "hot", "tropical"],
  mild: ["temperate", "warm"],
  cold: ["cold", "temperate"],
};

export function fitFor(c, p) {
  const pr = p.priorities || {};
  const langs = p.languages || [];
  const reasons = []; // {sign: +1|-1|0, text}
  let score = 0;
  const add = (pts, text) => { score += pts; reasons.push({ sign: Math.sign(pts), text }); };

  // Language
  const spoken = c.languages.filter((l) => langs.includes(l));
  if (spoken.length) add(3, `You speak ${spoken.map((l) => LANGUAGES[l] || l).join(", ")}, an official language.`);
  else if (pr.english && c.languages.includes("en")) reasons.push({ sign: 0, text: "English is an official language." });
  else add(-2, `Official language: ${c.languages.map((l) => LANGUAGES[l] || l).join(", ")} — you did not list it.`);

  if (pr.english) {
    if (c.languages.includes("en")) add(2, "English is an official language.");
    else add(-1, "English is not an official language.");
  }

  // Climate
  if (p.climate && p.climate !== "any") {
    const ok = CLIMATE_OK[p.climate] || [];
    if (c.climate.some((k) => ok.includes(k))) add(2, `Climate matches your preference (${c.climate.join(" / ")}).`);
    else add(-2, `Climate is ${c.climate.join(" / ")}, not what you prefer.`);
  }

  // Safety (homicide rate)
  const w = pr.safety ? 2 : 1;
  if (c.homicide == null) {
    reasons.push({ sign: 0, text: "No recent official homicide data." });
  } else {
    const h = c.homicide;
    const t = `${h.toFixed(1)} homicides per 100,000 people (${c.homicideYear}).`;
    if (h < 1) add(2 * w, "Very low homicide rate: " + t);
    else if (h < 2) add(1 * w, "Low homicide rate: " + t);
    else if (h < 5) reasons.push({ sign: 0, text: "Moderate homicide rate: " + t });
    else add(-2 * w, "High homicide rate: " + t);
  }

  // Cost (price level)
  if (pr.cost) {
    const pl = Math.round(c.priceLevel * 100);
    const t = `Price level ${pl} (USA = 100, ${c.priceYear}).`;
    if (c.priceLevel < 0.5) add(4, "Much lower price level. " + t);
    else if (c.priceLevel < 0.7) add(2, "Lower price level. " + t);
    else if (c.priceLevel < 0.85) add(0, "Average price level. " + t);
    else add(-2, "High price level. " + t);
  }

  // EU
  if (pr.eu) {
    if (c.eu) add(2, "EU member state.");
    else if (c.schengen) add(1, "Not in the EU, but in the Schengen area.");
    else add(-2, "Not in the EU.");
  }

  return { score, reasons };
}

function fitLabel(score, max) {
  const r = max > 0 ? score / max : 0;
  if (r >= 0.7) return "Strong fit";
  if (r >= 0.4) return "Good fit";
  if (r >= 0) return "Partial fit";
  return "Weak fit";
}

export function maxFit(p) {
  const pr = p.priorities || {};
  return 3 + (pr.english ? 2 : 0) + (p.climate && p.climate !== "any" ? 2 : 0) + (pr.safety ? 4 : 2) + (pr.cost ? 4 : 0) + (pr.eu ? 2 : 0);
}

/* ---------------------------------------------------------------- */
/* 3. Spain — international remote worker route                     */
/* ---------------------------------------------------------------- */

export function evaluateSpainDNV(p, date = new Date()) {
  const checks = [];
  const missing = [];
  const obstacles = [];
  const set = (id, status, note, question) => {
    checks.push({ id, status, note });
    if (status === "unknown" && question) missing.push({ id, question });
    if (status === "not_met") obstacles.push({ id, text: note });
  };
  const fam = familyCount(p);
  const th = DNV.incomeThresholds(fam, date);
  const inSpain = p.residence === "ES";
  const path = inSpain && ["visitor", "temporary"].includes(p.residenceStatus) && p.permitType !== "non_lucrative" ? "inSpain" : "consulate";

  // Nationality
  if (isFreeMovementCitizen(p)) {
    return {
      routeId: DNV.ROUTE.id, status: "not_applicable",
      headline: "Not needed: as an EU/EEA/Swiss citizen you can already live and work in Spain under free movement rules.",
      checks: [{ id: "nationality", status: "na", note: "EU/EEA/Swiss citizens cannot use this permit and do not need it." }],
      missing: [], obstacles: [], thresholds: th, path: null,
    };
  }
  if (!(p.citizenships || []).length) set("nationality", "unknown", "Citizenship not provided.", "What is your citizenship?");
  else if (p.age != null && p.age < 18) set("nationality", "not_met", "Applicants must be 18 or older.");
  else if (p.age == null) set("nationality", "unknown", "Age not provided — applicants must be 18 or older.", "How old are you?");
  else set("nationality", "met", "Non-EU national, 18 or older.");

  // Remote work type
  const remoteTypes = ["remote_employee", "remote_freelancer", "business_owner"];
  if (!p.work) set("remote", "unknown", "Type of work not provided.", "How do you earn your income?");
  else if (!remoteTypes.includes(p.work)) {
    const why = {
      local_employee: "This permit is only for remote work for companies outside Spain; a local job does not qualify.",
      retired: "This permit requires income from current remote work; pensions or passive income do not qualify.",
      student: "This permit requires remote work for foreign companies; studying alone does not qualify.",
      not_working: "This permit requires income from current remote work.",
    }[p.work] || "Your type of work does not match this permit.";
    set("remote", "not_met", why);
  } else set("remote", "met", "You work remotely.");

  // Foreign employer / Spanish share
  if (p.work === "remote_employee" || p.work === "business_owner") {
    if (p.employerLocation === "abroad") set("foreign-employer", "met", "Your employer is located outside Spain.");
    else if (p.employerLocation === "spain") set("foreign-employer", "not_met", "Employees may only work for companies located outside Spain.");
    else set("foreign-employer", "unknown", "Employer location not confirmed.", "Is your employer (or your company) located outside Spain?");
  } else if (p.work === "remote_freelancer") {
    const s = p.spanishShare;
    if (s == null || s === "") set("foreign-employer", "unknown", "Share of work for Spanish companies not provided.", "What share of your work is for Spanish companies?");
    else if (Number(s) <= 20) set("foreign-employer", "met", `Work for Spanish companies is ${Number(s)}% — within the 20% limit.`);
    else set("foreign-employer", "not_met", `Work for Spanish companies is ${Number(s)}% — the limit is 20%.`);
  }

  // Relationship length
  if (remoteTypes.includes(p.work)) {
    if (p.work === "business_owner" && p.owns100 === "yes") set("relationship", "met", "You are the sole owner or control the company, so the relationship length is assumed.");
    else if (p.relationshipMonths == null || p.relationshipMonths === "") set("relationship", "unknown", "Length of the working relationship not provided.", "How many months have you worked with your current employer or clients?");
    else if (Number(p.relationshipMonths) >= 3) set("relationship", "met", `${Number(p.relationshipMonths)} months with your employer or clients (minimum 3).`);
    else set("relationship", "not_met", `${Number(p.relationshipMonths)} months with your employer or clients — at least 3 are required before applying.`);

    // Company age
    if (p.companyAge === "yes") set("company-age", "met", "The company has operated for at least 1 year.");
    else if (p.companyAge === "no") set("company-age", "not_met", "The company must have operated for at least 1 year.");
    else set("company-age", "unknown", "Not confirmed whether the company has operated for at least 1 year.", "Has your employer or main client company operated for at least 1 year?");
  }

  // Qualification
  if (p.qualification === "degree") set("qualification", "met", "You hold a degree or equivalent qualification.");
  else if (p.qualification === "experience") set("qualification", "met", "You have at least 3 years of professional experience.");
  else if (p.qualification === "neither") set("qualification", "not_met", "A degree or at least 3 years of professional experience is required.");
  else set("qualification", "unknown", "Qualification not provided.", "Do you have a degree, or at least 3 years of professional experience?");

  // Income — official threshold is the monthly SMI × share (see route-es-dnv.js).
  const inc = p.income === "" || p.income == null ? null : Number(p.income);
  const sav = Number(p.savings) || 0;
  const months = DNV.SAVINGS_MONTHS[path];
  const nx = th.next;
  const nextNote = nx ? ` From ${fmtDay(nx.from)} the minimum rises to ${fmtEUR(nx.monthly)} (new minimum wage), and applications decided after that date may be assessed against it.` : "";
  if (inc == null) {
    set("income", "unknown", `Income not provided. Required: at least ${fmtEUR(th.monthly)} gross per month from work for your household.${nextNote}`, "What is your gross monthly income from work?");
  } else if (inc <= 0) {
    set("income", "not_met", "This permit requires current income from remote work; savings alone are not enough.");
  } else if (inc >= th.monthly && (!nx || inc >= nx.monthly)) {
    const margin = inc < th.monthly12 ? ` It is below ${fmtEUR(th.monthly12)} (annual minimum wage ÷ 12), so keep a margin in case an examiner calculates differently.` : "";
    set("income", "met", `${fmtEUR(inc)} per month meets the minimum of ${fmtEUR(th.monthly)} for your household.${margin}`);
  } else if (inc >= th.monthly) {
    set("income", "unknown", `${fmtEUR(inc)} per month meets today's minimum of ${fmtEUR(th.monthly)}, but not ${fmtEUR(nx.monthly)}, which applies from ${fmtDay(nx.from)}. Which figure applies depends on when your application is decided.`, `Ask a lawyer whether ${fmtEUR(th.monthly)} or ${fmtEUR(nx.monthly)} will apply to your application.`);
  } else {
    const target = nx ? nx.monthly : th.monthly;
    const targetLabel = nx ? `${fmtEUR(target)} (the minimum from ${fmtDay(nx.from)}; ${fmtEUR(th.monthly)} until then)` : fmtEUR(target);
    const gap = target - inc;
    const needed = gap * months;
    const period = path === "inSpain" ? `${months} months (3-year permit from Spain)` : `${months} months (1-year visa)`;
    if (sav >= needed) {
      set("income", "unknown", `${fmtEUR(inc)} per month is below ${targetLabel}. Savings can top up income from work for the whole validity requested: about ${fmtEUR(needed)} for ${period}; you have ${fmtEUR(sav)}. How savings are assessed is not published — a lawyer must confirm.`, "Will my savings be accepted to cover the income shortfall?");
    } else {
      set("income", "not_met", `${fmtEUR(inc)} per month is below the minimum of ${targetLabel} for your household, and your savings (${fmtEUR(sav)}) do not cover the gap for ${period} (about ${fmtEUR(needed)}).`);
    }
  }

  // Criminal record
  if (p.criminal === "none") set("criminal", "met", "No criminal record declared.");
  else if (p.criminal === "yes") set("criminal", "not_met", "A criminal record in Spain or your countries of residence (last 2 years) usually prevents approval. A lawyer must review your case.");
  else set("criminal", "unknown", "Criminal record not confirmed.", "Do you have a criminal record in any country where you lived in the last 5 years?");

  // Legal stay in Spain
  if (inSpain && p.residenceStatus === "irregular") set("legal-stay", "not_met", "You cannot apply while staying in Spain irregularly.");
  else if (inSpain && !p.residenceStatus) set("legal-stay", "unknown", "Your current status in Spain is not provided.", "What is your current legal status in Spain?");
  else set("legal-stay", "met", inSpain ? "You are in Spain legally." : "You are not in Spain irregularly.");

  // Non-lucrative permit holders cannot switch (UGE FAQ Q12)
  if (inSpain && p.residenceStatus === "temporary" && p.permitType === "non_lucrative") {
    set("switch", "not_met", "Holders of a non-lucrative residence permit cannot switch to this permit from Spain.");
  }

  // Students may switch only if registered in Spanish Social Security since the remote work began (UGE FAQ Q13)
  if (inSpain && p.residenceStatus === "temporary" && p.permitType === "study") {
    set("switch", "unknown", "Students with a stay that allows work can switch only if they have been registered in Spanish Social Security since the remote work began.", "Have you been registered in Spanish Social Security since you started the remote work?");
  }

  // EU free-movement law also covers non-EU family members of EU citizens (Ley 14/2013 art. 61.2; UGE FAQ Q4)
  if (p.familyEU === "eu") {
    set("eu-family", "unknown", "Your spouse or partner is an EU/EEA/Swiss citizen. If EU free-movement law applies to you, you must use the EU family-member residence card instead of this permit.", "Does EU free-movement law apply to me as the family member of an EU citizen?");
  } else if (p.familyEU === "es") {
    set("eu-family", "unknown", "Your spouse or partner is a Spanish citizen. Official pages do not say whether family members of Spanish nationals can use this permit; there is a separate family-member regime.", "As the family member of a Spanish citizen, should I use this permit or the family-member regime?");
  }

  let status = "likely";
  if (checks.some((c) => c.status === "not_met")) status = "not_eligible";
  else if (checks.some((c) => c.status === "unknown")) status = "possible";

  const headline = {
    likely: "Based on your answers you appear to meet the main requirements. This is a preliminary automated check, not a legal opinion.",
    possible: "You may qualify, but some information is missing or needs a lawyer's confirmation.",
    not_eligible: "Based on your answers, at least one requirement is not met.",
  }[status];

  return { routeId: DNV.ROUTE.id, status, headline, checks, missing, obstacles, thresholds: th, path };
}

/* ---------------------------------------------------------------- */
/* 4. Plan: documents, steps, lawyer questions                      */
/* ---------------------------------------------------------------- */

export function documentsFor(p) {
  const D = DNV.ROUTE.documents;
  let list = [...D.common];
  if (p.work === "remote_employee") list = list.concat(D.employee);
  if (p.work === "remote_freelancer") list = list.concat(D.freelancer);
  if (p.work === "business_owner") list = list.concat(D.employee.filter((d) => d.id !== "contract"), p.owns100 === "yes" ? D.owner : []);
  if (familyCount(p) > 0) list = list.concat(D.family);
  return list;
}

export function stepsFor(p, dnv) {
  const steps = [];
  const s = (title, detail, sources = []) => steps.push({ id: "step-" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), title, detail, sources });
  if (dnv.missing.length) s("Resolve the open points", "Complete the missing information in your case, and confirm uncertain points with a lawyer.");
  s("Collect work documents", p.work === "remote_freelancer"
    ? "Client contracts covering at least the last 3 months, invoices for the last 3 months and a bank certificate showing the payments, and registry certificates showing your clients' companies have operated for at least 1 year."
    : "Your contract (at least 3 months), payslips for the last 3 months with a matching bank certificate, the company registry certificate (at least 1 year of activity) and a letter from the employer authorising remote work from Spain with your salary in euros.", ["docsMain"]);
  s("Order criminal record certificates", "From every country where you lived in the last 2 years, plus a sworn declaration for 5 years. They must be legalised or apostilled and translated by a sworn translator. Check how recent your consulate requires them to be.", ["law", "docsMain", "consulate"]);
  s("Arrange Social Security coverage", p.work === "remote_freelancer"
    ? "Freelancers must register in the Spanish self-employed scheme (RETA). Budget for the monthly contribution."
    : "Ask your home Social Security institution whether an agreement with Spain applies and whether it will issue a certificate covering telework from Spain. If not, your employer must register in Spanish Social Security.", ["faq", "docsMain"]);
  s("Get health insurance", "Public, or private with an insurer authorised in Spain — no co-payments or waiting periods. Not needed if you will be covered by Spanish Social Security.", ["faq"]);
  if (familyCount(p) > 0) s("Prepare family documents", "Marriage or partnership and birth certificates, legalised or apostilled with sworn translation; one application and fee per family member.", ["docsFamily"]);
  if (dnv.path === "inSpain") {
    s("Get a digital certificate", "Applications to the UGE-CE are filed online only and require a digital certificate.", ["filing"]);
    s("Pay the fee", "Form 790 code 038 — 73.26 € per applicant, including each family member.", ["fee", "faq"]);
    s("File the application while your stay is still legal", "Form MI-T on the Ministry's electronic office (MI-F for family members). Filing extends your legal stay until the decision.", ["filing", "law"]);
    s("Wait for the decision", "The legal deadline is 20 days; without a decision in time, the permit is granted by administrative silence.", ["law"]);
    s("After approval", "Register with Social Security (otherwise the permit can be terminated) and apply for your foreigner identity card (TIE).", ["faq", "law"]);
  } else {
    s("Check your consulate's own requirements", "Find the Spanish consulate for your place of residence. Its document list, fee and appointment process may differ from the general rules.", ["consulate"]);
    s("Apply for the telework visa", "Submit your application at the consulate. The legal deadline for a decision is 10 working days, extendable if more documents or an interview are requested.", ["law", "consulate"]);
    s("Move and register", "The visa (up to 1 year) lets you live and work remotely in Spain. Register with Social Security.", ["law", "faq"]);
    s("Apply for the 3-year permit", "Within 60 calendar days before the visa expires, apply from Spain to the UGE-CE for the residence permit (up to 3 years).", ["law"]);
  }
  if (p.work === "remote_employee" && p.spainTaxResident5y !== "yes") {
    s("Consider the special tax regime", "Remote employees on this visa may opt for the special regime (24% on employment income up to 600,000 €) if not Spanish tax residents in the previous 5 years. You opt in with form 149 within 6 months of starting Social Security registration. Get tax advice first.", ["tax"]);
  }
  return steps;
}

export function lawyerQuestions(p, dnv) {
  const q = [];
  const c = (p.citizenships || []).map(countryName).join(", ");
  if (dnv.checks.find((x) => x.id === "income" && x.status !== "met"))
    q.push("Is my income (and savings, if needed) enough, and which year's minimum wage will apply when my application is decided?");
  if (p.work !== "remote_freelancer")
    q.push(`Does a Social Security agreement between Spain and ${p.residence ? countryName(p.residence) : "my country"} cover my telework, and how do I obtain the certificate?`);
  if (p.regulatedProfession === "yes" || p.regulatedProfession === "unknown")
    q.push("Is my profession regulated in Spain, and do I need degree homologation or a notarised declaration?");
  if (p.criminal !== "none") q.push("How does my criminal record history affect the application?");
  if (dnv.path === "consulate") q.push("Which documents and certificate dates does my consulate require beyond the general list?");
  if (dnv.path === "inSpain") q.push("Can a representative file my application with their digital certificate?");
  if (p.work === "remote_freelancer") q.push("As a freelancer, which tax regime applies to me in Spain, and what will RETA contributions cost?");
  if (p.work === "remote_employee") q.push("Do I qualify for the special tax regime (art. 93 LIRPF), and what are the consequences in my home country?");
  if (p.work === "business_owner") q.push("How should I document my ownership and the company's activity?");
  if (familyCount(p) > 0) q.push("What documents do my family members need, and should we apply together or later?");
  q.push("Do the years on this permit count towards long-term residence or citizenship?");
  if (c) q.push(`Are there any specific issues for citizens of ${c}?`);
  return q;
}

/* ---------------------------------------------------------------- */
/* 5. Whole case                                                    */
/* ---------------------------------------------------------------- */

export function analyse(p, date = new Date()) {
  const dnv = evaluateSpainDNV(p, date);
  const max = maxFit(p);
  const countries = COUNTRIES.filter((c) => c.code !== p.residence)
    .map((c) => {
      const fit = fitFor(c, p);
      const access = accessFor(c.code, p, dnv);
      return { code: c.code, name: c.name, fit: { ...fit, label: fitLabel(fit.score, max) }, access };
    })
    .sort((a, b) => b.fit.score - a.fit.score || a.access.rank - b.access.rank || a.name.localeCompare(b.name));

  // Options you can act on now: fit not weak AND a usable legal basis.
  const usable = (a) => a.access.rank <= 3;
  const options = countries.filter((c) => usable(c)).sort((a, b) => a.access.rank - b.access.rank || b.fit.score - a.fit.score);

  let recommended = null;
  if (dnv.status === "likely" || dnv.status === "possible") recommended = { routeId: DNV.ROUTE.id, country: "ES" };

  const plan = recommended
    ? { documents: documentsFor(p), steps: stepsFor(p, dnv), questions: lawyerQuestions(p, dnv) }
    : null;

  return {
    engine: ENGINE_VERSION,
    routeDataVerified: DNV.LAST_VERIFIED,
    countries,
    options,
    routes: { [DNV.ROUTE.id]: dnv },
    recommended,
    plan,
    freeMovement: isFreeMovementCitizen(p),
  };
}

/* ---------------------------------------------------------------- */
/* 6. Material facts — a change requires new legal review           */
/* ---------------------------------------------------------------- */

export const MATERIAL_FIELDS = [
  "age", "citizenships", "residence", "residenceStatus", "permitType", "work", "employerLocation",
  "spanishShare", "relationshipMonths", "owns100", "companyAge", "qualification", "regulatedProfession",
  "income", "savings", "partner", "children", "parents", "criminal", "spainTaxResident5y",
];
// Added later: included in the hash only when answered, so older cases keep their hash.
const OPTIONAL_MATERIAL = ["familyEU"];

export function materialFacts(p) {
  const out = {};
  for (const k of MATERIAL_FIELDS) {
    let v = p[k];
    if (Array.isArray(v)) v = [...v].sort();
    if (v === "" || v === undefined) v = null;
    out[k] = v;
  }
  for (const k of OPTIONAL_MATERIAL) if (p[k] != null && p[k] !== "" && p[k] !== "no") out[k] = p[k];
  return out;
}

// Small deterministic hash (FNV-1a, 32-bit) — enough to detect changes, not a security control.
export function factsHash(p) {
  const s = JSON.stringify(materialFacts(p));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}
