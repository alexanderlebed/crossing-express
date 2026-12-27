// Crossing case engine — pure functions, no DOM, no network.
// Input: a profile (answers). Output: a structured case analysis.
// Keep this file free of browser APIs so it runs in Node tests.

import { COUNTRIES, byCode, hasFreeMovementIn, FREE_MOVEMENT, LANGUAGES, ISO_CODES } from "./data/countries.js";
import * as DNV from "./data/route-es-dnv.js";
import { isoDay } from "./data/versioned.js";
import { t, eur, day, country } from "./i18n.js";

export const ENGINE_VERSION = "1.1.0";
// Version of the legal rules a review is made against: engine logic + date the route data was verified.
export const RULES_VERSION = `${ENGINE_VERSION}+${DNV.LAST_VERIFIED}`;

const fmtEUR = (n) => "€" + Math.round(n).toLocaleString("en-GB");
const fmtDay = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const REGION = (() => { try { return new Intl.DisplayNames(["en"], { type: "region" }); } catch { return null; } })();
const countryName = (code) => { try { return (code && REGION ? REGION.of(code) : code) || code; } catch { return String(code); } };

export function familyCount(p) {
  return (p.partner ? 1 : 0) + (p.children | 0) + (p.adultChildren | 0) + (p.parents | 0);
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

const REMOTE_TYPES = ["remote_employee", "remote_freelancer", "business_owner"];
const VISITOR_LIKE = ["visitor"];

// Which way to apply, and whether the place of filing is allowed.
export function filingPath(p) {
  const inSpain = p.residence === "ES";
  if (!inSpain) return "consulate";
  if (["visitor", "temporary"].includes(p.residenceStatus) && p.permitType !== "non_lucrative") return "inSpain";
  return "consulate";
}

// The date that decides which legal values apply: the planned filing month if it is in the future.
export function assessmentDate(p, today = new Date()) {
  const now = isoDay(today);
  const f = typeof p.filingDate === "string" && /^\d{4}-\d{2}$/.test(p.filingDate) ? p.filingDate + "-01" : null;
  return f && f > now ? f : now;
}

export function evaluateSpainDNV(raw, today = new Date()) {
  const p = normalizeProfile(raw);
  const checks = [];
  const missing = [];
  const obstacles = [];
  const set = (id, status, note, question) => {
    checks.push({ id, status, note });
    if (status === "unknown" && question) missing.push({ id, question });
    if (status === "not_met") obstacles.push({ id, text: note });
  };
  const fam = familyCount(p);
  const date = assessmentDate(p, today);
  const th = DNV.incomeThresholds(fam, date);
  const inSpain = p.residence === "ES";
  const path = filingPath(p);
  const work = p.work;
  const base = { routeId: DNV.ROUTE.id, thresholds: th, path, assessedOn: date };

  // Not needed: EU/EEA/Swiss citizens
  if (isFreeMovementCitizen(p)) {
    return {
      ...base, status: "not_applicable", path: null,
      headline: t("dnv.na.eu", "Not needed: as an EU/EEA/Swiss citizen you can already live and work in Spain under free movement rules."),
      checks: [{ id: "nationality", status: "na", note: t("dnv.na.eu.note", "EU/EEA/Swiss citizens cannot use this permit and do not need it.") }],
      missing: [], obstacles: [],
    };
  }
  // Not needed: already a permanent resident of Spain
  if (inSpain && p.residenceStatus === "permanent") {
    return {
      ...base, status: "not_applicable", path: null,
      headline: t("dnv.na.permanent", "Not needed: you told us you already have permanent residence in Spain, which lets you live and work there. A lawyer can confirm whether changing permit would bring you anything."),
      checks: [{ id: "legal-stay", status: "na", note: t("dnv.na.permanent.note", "Permanent (long-term) residents of Spain do not need this permit.") }],
      missing: [], obstacles: [],
    };
  }

  // Nationality and age
  if (!(p.citizenships || []).length) set("nationality", "unknown", t("dnv.nat.missing", "Citizenship not provided."), t("q.citizenship", "What is your citizenship?"));
  else if (p.age == null) set("nationality", "unknown", t("dnv.age.missing", "Age not provided — applicants must be 18 or older."), t("q.age", "How old are you?"));
  else if (p.age < 18) set("nationality", "not_met", t("dnv.age.minor", "Applicants must be 18 or older."));
  else set("nationality", "met", t("dnv.nat.met", "Non-EU national, 18 or older."));

  // Work type and exclusively remote work
  if (!work) set("remote", "unknown", t("dnv.work.missing", "Type of work not provided."), t("q.work", "How do you earn your income?"));
  else if (!REMOTE_TYPES.includes(work)) {
    const why = {
      local_employee: t("dnv.work.local", "This permit is only for remote work for companies outside Spain; a local job does not qualify."),
      retired: t("dnv.work.retired", "This permit requires income from current remote work; pensions or passive income do not qualify."),
      student: t("dnv.work.student", "This permit requires remote work for foreign companies; studying alone does not qualify."),
      not_working: t("dnv.work.none", "This permit requires income from current remote work."),
    }[work] || t("dnv.work.other", "Your type of work does not match this permit.");
    set("remote", "not_met", why);
  } else if (p.remoteOnly === "yes") set("remote", "met", t("dnv.remote.met", "Your work can be done entirely remotely."));
  else if (p.remoteOnly === "no") set("remote", "not_met", t("dnv.remote.no", "The work must be done exclusively remotely, using computers and telecommunications. Work that needs your physical presence does not qualify."));
  else set("remote", "unknown", t("dnv.remote.unknown", "Not confirmed that all of your work can be done remotely."), t("q.remoteOnly", "Can all of your work be done remotely, without being physically present anywhere?"));

  // Foreign employer / Spanish share
  if (work === "remote_employee" || work === "business_owner") {
    if (p.employerLocation === "abroad") set("foreign-employer", "met", t("dnv.emp.abroad", "Your employer is located outside Spain."));
    else if (p.employerLocation === "spain") set("foreign-employer", "not_met", t("dnv.emp.spain", "Employees may only work for companies located outside Spain."));
    else set("foreign-employer", "unknown", t("dnv.emp.unknown", "Employer location not confirmed."), t("q.employerLocation", "Is your employer (or your company) located outside Spain?"));
  } else if (work === "remote_freelancer") {
    const s = p.spanishShare;
    if (s == null) set("foreign-employer", "unknown", t("dnv.share.missing", "Share of work for Spanish companies not provided."), t("q.spanishShare", "What share of your work is for Spanish companies?"));
    else if (s <= 20) set("foreign-employer", "met", t("dnv.share.ok", "Work for Spanish companies is {s}% — within the 20% limit.", { s }));
    else set("foreign-employer", "not_met", t("dnv.share.over", "Work for Spanish companies is {s}% — the limit is 20%.", { s }));
  }

  if (REMOTE_TYPES.includes(work)) {
    // Relationship length
    if (work === "business_owner" && p.owns100 === "yes") set("relationship", "met", t("dnv.rel.owner", "You are the sole owner or control the company, so the relationship length is assumed."));
    else if (p.relationshipMonths == null) set("relationship", "unknown", t("dnv.rel.missing", "Length of the working relationship not provided."), t("q.relationship", "How many months have you worked with your current employer or clients?"));
    else if (p.relationshipMonths >= 3) set("relationship", "met", t("dnv.rel.ok", "{m} {m|one=month|other=months} with your employer or clients (minimum 3).", { m: p.relationshipMonths }));
    else set("relationship", "not_met", t("dnv.rel.short", "{m} {m|one=month|other=months} with your employer or clients — at least 3 are required before applying.", { m: p.relationshipMonths }));

    // Company age
    if (p.companyAge === "yes") set("company-age", "met", t("dnv.co.ok", "The company has operated for at least 1 year."));
    else if (p.companyAge === "no") set("company-age", "not_met", t("dnv.co.no", "The company must have operated for at least 1 year."));
    else set("company-age", "unknown", t("dnv.co.unknown", "Not confirmed whether the company has operated for at least 1 year."), t("q.companyAge", "Has your employer or main client company operated for at least 1 year?"));

    // Permission to work remotely from Spain
    const freelancer = work === "remote_freelancer";
    if (p.remoteAllowed === "yes") set("remote-permission", "met", freelancer
      ? t("dnv.perm.ok.free", "Your client contracts allow you to work remotely from Spain.")
      : t("dnv.perm.ok", "Your employer will give you a letter allowing remote work from Spain, stating your salary in euros."));
    else if (p.remoteAllowed === "no") set("remote-permission", "not_met", freelancer
      ? t("dnv.perm.no.free", "Your client contracts must allow you to work remotely from Spain.")
      : t("dnv.perm.no", "The employer must authorise remote work from Spain in a letter that also states your salary in euros, your role and main duties."));
    else set("remote-permission", "unknown", t("dnv.perm.unknown", "Not confirmed that your employer or clients allow you to work from Spain."),
      freelancer ? t("q.remoteAllowed.free", "Do your client contracts allow you to work remotely from Spain?") : t("q.remoteAllowed", "Will your employer give you a letter allowing you to work remotely from Spain?"));
  }

  // Qualification
  if (p.qualification === "degree") set("qualification", "met", t("dnv.qual.degree", "You hold a degree or equivalent qualification."));
  else if (p.qualification === "experience") set("qualification", "met", t("dnv.qual.exp", "You have at least 3 years of professional experience in similar functions."));
  else if (p.qualification === "neither") set("qualification", "not_met", t("dnv.qual.no", "A degree or at least 3 years of professional experience is required."));
  else set("qualification", "unknown", t("dnv.qual.unknown", "Qualification not provided."), t("q.qualification", "Do you have a degree, or at least 3 years of professional experience?"));

  // Income — official threshold is the monthly SMI × share, on the assessment date.
  const inc = p.income;
  const sav = p.savings || 0;
  const months = DNV.SAVINGS_MONTHS[path];
  const nx = th.next;
  const period = path === "inSpain"
    ? t("dnv.inc.period.permit", "{m} months (3-year permit from Spain)", { m: months })
    : t("dnv.inc.period.visa", "{m} months (1-year visa)", { m: months });
  const nextNote = nx ? " " + t("dnv.inc.nextNote", "From {d} the minimum rises to {n} (new minimum wage).", { d: day(nx.from), n: eur(nx.monthly) }) : "";
  if (inc == null) {
    set("income", "unknown", t("dnv.inc.missing", "Income not provided. Required: at least {min} gross per month from work for your household.", { min: eur(th.monthly) }) + nextNote, t("q.income", "What is your gross monthly income from work?"));
  } else if (inc <= 0) {
    set("income", "not_met", t("dnv.inc.zero", "This permit requires current income from remote work; savings alone are not enough."));
  } else if (inc >= th.monthly && (!nx || inc >= nx.monthly)) {
    const margin = inc < th.monthly12 ? " " + t("dnv.inc.margin", "It is below {m12} (annual minimum wage ÷ 12), so keep a margin in case an examiner calculates differently.", { m12: eur(th.monthly12) }) : "";
    set("income", "met", t("dnv.inc.met", "{inc} per month meets the minimum of {min} for your household.", { inc: eur(inc), min: eur(th.monthly) }) + margin);
  } else if (inc >= th.monthly) {
    set("income", "unknown",
      t("dnv.inc.between", "{inc} per month meets the minimum of {min}, but not {n}, which applies from {d}. Which figure applies depends on when your application is decided.", { inc: eur(inc), min: eur(th.monthly), n: eur(nx.monthly), d: day(nx.from) }),
      t("q.incomeYear", "Will {min} or {n} apply to my application?", { min: eur(th.monthly), n: eur(nx.monthly) }));
  } else {
    const target = nx ? nx.monthly : th.monthly;
    const targetLabel = nx ? t("dnv.inc.targetNext", "{n} (the minimum from {d}; {min} until then)", { n: eur(target), d: day(nx.from), min: eur(th.monthly) }) : eur(target);
    const needed = (target - inc) * months;
    if (sav >= needed) {
      set("income", "unknown", t("dnv.inc.savings", "{inc} per month is below {target}. Savings can top up income from work for the whole validity requested: about {need} for {period}; you have {sav}. How savings are assessed is not published — a lawyer must confirm.", { inc: eur(inc), target: targetLabel, need: eur(needed), period, sav: eur(sav) }),
        t("q.savings", "Will my savings be accepted to cover the income shortfall?"));
    } else if (sav > 0) {
      const covered = Math.floor(sav / (target - inc));
      set("income", "unknown", t("dnv.inc.partial", "{inc} per month is below {target}. Your savings ({sav}) cover the gap for about {c} {c|one=month|other=months}; the maximum validity is {period}. You may be able to request a shorter validity — a lawyer must confirm.", { inc: eur(inc), target: targetLabel, sav: eur(sav), c: covered, period }),
        t("q.savingsShorter", "Can I request a shorter validity that my savings cover, and how is it assessed?"));
    } else {
      set("income", "not_met", t("dnv.inc.short", "{inc} per month is below the minimum of {target} for your household, and you have no savings to cover the gap.", { inc: eur(inc), target: targetLabel }));
    }
  }

  // Criminal record — never an automatic "no": only crimes under Spanish law, last 2 years, count.
  if (p.criminal === "none") set("criminal", "met", t("dnv.crim.none", "No criminal record declared."));
  else if (p.criminal === "yes") set("criminal", "unknown", t("dnv.crim.yes", "You declared a criminal record. Only offences that are crimes under Spanish law, in Spain or your countries of residence in the last 2 years, count against you. A lawyer must assess it before you apply."),
    t("q.criminalAssess", "Does my criminal record count under Spanish law, and how does it affect the application?"));
  else set("criminal", "unknown", t("dnv.crim.unknown", "Criminal record not confirmed."), t("q.criminal", "Do you have a criminal record in Spain or in any country where you lived in the last 2 years?"));

  // Where you can apply
  if (inSpain) {
    if (p.residenceStatus === "irregular") set("legal-stay", "not_met", t("dnv.stay.irregular", "You cannot apply while staying in Spain irregularly."));
    else if (!p.residenceStatus) set("legal-stay", "unknown", t("dnv.stay.missing", "Your current status in Spain is not provided."), t("q.statusSpain", "What is your current legal status in Spain?"));
    else if (p.residenceStatus === "citizen") set("legal-stay", "unknown", t("dnv.stay.citizen", "You said you are a citizen of Spain, but Spain is not among your citizenships."), t("q.statusSpainFix", "Please check your citizenship and your status in Spain."));
    else set("legal-stay", "met", t("dnv.stay.ok", "You are in Spain legally, so you can apply from inside Spain."));
    if (p.residenceStatus === "temporary" && p.permitType === "non_lucrative")
      set("switch", "not_met", t("dnv.switch.nonlucrative", "Holders of a non-lucrative residence permit cannot switch to this permit from Spain."));
    else if (p.residenceStatus === "temporary" && p.permitType === "study")
      set("switch", "unknown", t("dnv.switch.study", "Students with a stay that allows work can switch only if they have been registered in Spanish Social Security since the remote work began."), t("q.switchStudy", "Have you been registered in Spanish Social Security since you started the remote work?"));
    else if (p.residenceStatus === "temporary")
      set("switch", "unknown", t("dnv.switch.other", "Official pages do not list every permit that can switch to this one from inside Spain."), t("q.switchOther", "Can I switch from my current permit to this one without leaving Spain?"));
  } else {
    const where = country(p.residence);
    if (!p.residence || !p.residenceStatus) set("filing-place", "unknown", t("dnv.place.missing", "Your status in the country where you live is not provided."), t("q.statusHome", "What is your legal status in the country where you live?"));
    else if (p.residenceStatus === "irregular") set("filing-place", "not_met", t("dnv.place.irregular", "Consulates accept applications from people legally resident in their district. Without legal status in {c}, you cannot apply at the Spanish consulate there — you would need to apply where you legally reside.", { c: where }));
    else if (VISITOR_LIKE.includes(p.residenceStatus)) set("filing-place", "unknown", t("dnv.place.visitor", "You are a visitor in {c}. Consulates generally accept applications only from legal residents of their district, so you may need to apply in the country where you legally reside.", { c: where }), t("q.filingPlace", "Which Spanish consulate can accept my application, given where I legally reside?"));
    else set("filing-place", "met", t("dnv.place.ok", "You can apply at the Spanish consulate responsible for {c}, where you live legally.", { c: where }));
  }

  // Health insurance (art. 62.3 Ley 14/2013) and Social Security (art. 62.5; UGE documents)
  if (REMOTE_TYPES.includes(work)) {
    if (p.insurance === "ss") set("insurance", "met", t("dnv.ins.ss", "You will be covered by Spanish Social Security, so separate health insurance is not needed."));
    else if (p.insurance === "private") set("insurance", "met", t("dnv.ins.private", "Private health insurance with an insurer authorised in Spain, without co-payments or waiting periods."));
    else if (p.insurance === "none") set("insurance", "unknown", t("dnv.ins.none", "You need public cover or private health insurance with an insurer authorised in Spain — without co-payments or waiting periods, not travel insurance — before you apply."), t("q.insurance", "Which health insurance will cover me in Spain?"));
    else set("insurance", "unknown", t("dnv.ins.unknown", "Health insurance not confirmed."), t("q.insurance", "Which health insurance will cover me in Spain?"));

    const freelancer = work === "remote_freelancer";
    const ss = p.socialSecurity;
    if (freelancer) {
      if (ss === "reta") set("social-security", "met", t("dnv.ss.reta", "You will register in the Spanish self-employed scheme (RETA), which is mandatory for freelancers."));
      else if (ss === "none") set("social-security", "not_met", t("dnv.ss.reta.no", "Freelancers must register in the Spanish self-employed scheme (RETA)."));
      else set("social-security", "unknown", t("dnv.ss.unknown", "Social Security coverage not confirmed."), t("q.ssFree", "Will you register in the Spanish self-employed scheme (RETA)?"));
    } else {
      if (ss === "employer") set("social-security", "met", t("dnv.ss.employer", "Your employer will register in Spanish Social Security as a non-resident company."));
      else if (ss === "certificate") set("social-security", "met", t("dnv.ss.cert", "You will keep your home-country cover with a certificate issued under a Social Security agreement with Spain. An application for the certificate is not enough."));
      else if (ss === "none") set("social-security", "not_met", t("dnv.ss.none", "Registration is mandatory: either the employer registers in Spanish Social Security, or you have a certificate under an agreement covering telework from Spain."));
      else set("social-security", "unknown", t("dnv.ss.unknown", "Social Security coverage not confirmed."), t("q.ssEmp", "Will your employer register in Spanish Social Security, or will you get a certificate under a Social Security agreement?"));
    }
  }

  // Family
  if ((p.adultChildren | 0) + (p.parents | 0) > 0)
    set("family", "unknown", t("dnv.fam.dependent", "Adult children and parents can come only if they depend on you financially, and you must prove it."), t("q.dependency", "Can I prove that my adult children or parents depend on me financially?"));
  if (p.familyEU === "eu")
    set("eu-family", "unknown", t("dnv.eu.eu", "Your spouse or partner is an EU/EEA/Swiss citizen. If EU free-movement law applies to you, you must use the EU family-member residence card instead of this permit."), t("q.euFamily", "Does EU free-movement law apply to me as the family member of an EU citizen?"));
  else if (p.familyEU === "es")
    set("eu-family", "unknown", t("dnv.eu.es", "Your spouse or partner is a Spanish citizen. Official pages do not say whether family members of Spanish nationals can use this permit; there is a separate family-member regime."), t("q.esFamily", "As the family member of a Spanish citizen, should I use this permit or the family-member regime?"));

  let status = "likely";
  if (checks.some((c) => c.status === "not_met")) status = "not_eligible";
  else if (checks.some((c) => c.status === "unknown")) status = "possible";

  const headline = {
    likely: t("dnv.h.likely", "Based on your answers you appear to meet every requirement we check. This is a preliminary automated check, not a legal opinion."),
    possible: t("dnv.h.possible", "You may qualify, but some information is missing or needs a lawyer's confirmation."),
    not_eligible: t("dnv.h.not", "Based on your answers, at least one requirement is not met."),
  }[status];

  return { ...base, status, headline, checks, missing, obstacles };
}

/* ---------------------------------------------------------------- */
/* 4. Plan: documents, steps, lawyer questions                      */
/* ---------------------------------------------------------------- */

const tr = (prefix, it) => ({ ...it, title: t(`${prefix}.${it.id}`, it.title) });

export function documentsFor(p, path = filingPath(p)) {
  const D = DNV.ROUTE.documents;
  const onPath = (d) => !d.paths || d.paths.includes(path);
  let list = [...D.common];
  if (p.work === "remote_employee") list = list.concat(D.employee);
  if (p.work === "remote_freelancer") list = list.concat(D.freelancer);
  if (p.work === "business_owner") list = list.concat(D.employee.filter((d) => d.id !== "contract"), p.owns100 === "yes" ? D.owner : []);
  if (familyCount(p) > 0) list = list.concat(D.family.filter((d) => d.id !== "family-dependency" || (p.adultChildren | 0) + (p.parents | 0) > 0));
  return list.filter(onPath).map((d) => tr("doc", d));
}

export function stepsFor(p, dnv) {
  const steps = [];
  const s = (id, title, detail, sources = []) => steps.push({ id: "step-" + id, title, detail, sources });
  const fee = eur(DNV.ugeFee(dnv.assessedOn)).replace(/^€/, "") + " €";
  if (dnv.missing.length) s("resolve-the-open-points", t("step.resolve", "Resolve the open points"), t("step.resolve.d", "Complete the missing information in your case, and confirm uncertain points with a lawyer."));
  s("collect-work-documents", t("step.work", "Collect work documents"), p.work === "remote_freelancer"
    ? t("step.work.free", "Client contracts covering at least the last 3 months with terms that allow remote work from Spain, invoices for the last 3 months and a bank certificate showing the payments, and registry certificates showing your clients' companies have operated for at least 1 year.")
    : t("step.work.emp", "Your contract (at least 3 months), payslips for the last 3 months with a matching bank certificate, the company registry certificate (at least 1 year of activity) and a letter from the employer authorising remote work from Spain, stating your salary in euros, your role and main duties."), ["docsMain"]);
  s("order-criminal-record-certificates", t("step.crim", "Order criminal record certificates"), t("step.crim.d", "From every country where you lived in the last 2 years, plus a sworn declaration for 5 years. They must be legalised or apostilled and translated by a sworn translator. Some consulates ask for certificates covering 5 years."), ["law", "docsMain", "consulate"]);
  s("arrange-social-security-coverage", t("step.ss", "Arrange Social Security coverage"), p.work === "remote_freelancer"
    ? t("step.ss.free", "Freelancers must register in the Spanish self-employed scheme (RETA). Budget for the monthly contribution.")
    : t("step.ss.emp", "Either your employer registers in Spanish Social Security as a non-resident company, or you obtain a certificate of coverage under a Social Security agreement between Spain and the country where you are insured. An application for the certificate is not accepted."), ["faq", "docsMain"]);
  s("get-health-insurance", t("step.ins", "Get health insurance"), t("step.ins.d", "Public, or private with an insurer authorised in Spain — no co-payments or waiting periods. Not needed if you will be covered by Spanish Social Security."), ["faq"]);
  if (familyCount(p) > 0) s("prepare-family-documents", t("step.fam", "Prepare family documents"), t("step.fam.d", "Marriage or partnership and birth certificates, legalised or apostilled with sworn translation; proof of dependency for adult children or parents; one application and fee per family member."), ["docsFamily"]);
  if (dnv.path === "inSpain") {
    s("get-a-digital-certificate", t("step.cert", "Get a digital certificate"), t("step.cert.d", "Applications to the UGE-CE are filed online and require a digital certificate — yours, or a representative's."), ["filing"]);
    s("pay-the-fee", t("step.fee", "Pay the fee"), t("step.fee.d", "Form 790 code 038 — {fee} per applicant, including each family member.", { fee }), ["fee", "faq"]);
    s("file-the-application-while-your-stay-is-still-legal", t("step.file", "File the application while your stay is still legal"), t("step.file.d", "Form MI-T on the Ministry's electronic office (MI-F for family members). Filing extends your legal stay until the decision."), ["filing", "law"]);
    s("wait-for-the-decision", t("step.wait", "Wait for the decision"), t("step.wait.d", "The legal deadline is 20 working days; without a decision in time, the permit is granted by administrative silence."), ["law", "procedure"]);
    s("after-approval", t("step.after", "After approval"), t("step.after.d", "Register with Social Security (otherwise the permit can be terminated) and apply for your foreigner identity card (TIE)."), ["faq", "law"]);
  } else {
    s("check-your-consulate-s-own-requirements", t("step.consulate", "Find your consulate and its requirements"), t("step.consulate.d", "Find the Spanish consulate for the place where you legally reside in the official directory. Use its own document list, visa form and fee — they may differ from the general rules."), ["consulates", "consulate"]);
    s("apply-for-the-telework-visa", t("step.visa", "Apply for the telework visa"), t("step.visa.d", "Submit your application at the consulate. The legal deadline for a decision is 10 working days, longer only if other Schengen states must be consulted (art. 22 Visa Code)."), ["law", "visaCode", "consulate"]);
    s("move-and-register", t("step.move", "Move and register"), t("step.move.d", "The visa (up to 1 year) lets you live and work remotely in Spain. Register with Social Security."), ["law", "faq"]);
    s("apply-for-the-3-year-permit", t("step.permit", "Apply for the 3-year permit"), t("step.permit.d", "Within 60 calendar days before the visa expires, apply from Spain to the UGE-CE for the residence permit (up to 3 years)."), ["law"]);
  }
  if (p.work === "remote_employee" && p.spainTaxResident5y !== "yes") {
    s("consider-the-special-tax-regime", t("step.tax", "Consider the special tax regime"), t("step.tax.d", "Remote employees on this visa may opt for the special regime (24% on general income up to 600,000 €) if not Spanish tax residents in the previous 5 years. You opt in with form 149 within 6 months of registering with Social Security. Get tax advice first."), ["tax"]);
  }
  return steps;
}

export function lawyerQuestions(p, dnv) {
  const q = [];
  const cits = (p.citizenships || []).map(country).join(", ");
  const insuredIn = p.residence && p.residence !== "ES" ? country(p.residence) : t("q.l.insuredGeneric", "the country where I am insured");
  if (dnv.checks.find((x) => x.id === "income" && x.status !== "met"))
    q.push(t("q.l.income", "Is my income (and savings, if needed) enough, and which year's minimum wage will apply when my application is decided?"));
  if (p.work !== "remote_freelancer")
    q.push(t("q.l.ss", "Does a Social Security agreement between Spain and {c} cover my telework, and how do I obtain the certificate?", { c: insuredIn }));
  if (p.regulatedProfession === "yes" || p.regulatedProfession === "unknown")
    q.push(t("q.l.regulated", "Is my profession regulated in Spain, and do I need degree homologation or a notarised declaration?"));
  if (p.criminal !== "none") q.push(t("q.l.criminal", "Does my criminal record count under Spanish law, and how does it affect the application?"));
  if (dnv.path === "consulate") q.push(t("q.l.consulate", "Which consulate can accept my application, and which documents and certificate dates does it require beyond the general list?"));
  if (dnv.path === "inSpain") q.push(t("q.l.rep", "Can a representative file my application with their digital certificate?"));
  if (p.work === "remote_freelancer") q.push(t("q.l.free", "As a freelancer, which tax regime applies to me in Spain, and what will RETA contributions cost?"));
  if (p.work === "remote_employee") q.push(t("q.l.tax", "Do I qualify for the special tax regime (art. 93 LIRPF), and what are the consequences in my home country?"));
  if (p.work === "business_owner") q.push(t("q.l.owner", "How should I document my ownership or control and the company's activity?"));
  if (familyCount(p) > 0) q.push(t("q.l.family", "What documents do my family members need, and should we apply together or later?"));
  q.push(t("q.l.longterm", "Do the years on this permit count towards long-term residence or citizenship?"));
  if (cits) q.push(t("q.l.cit", "Are there any specific issues for citizens of {c}?", { c: cits }));
  return q;
}

/* ---------------------------------------------------------------- */
/* 5. Whole case                                                    */
/* ---------------------------------------------------------------- */

export function analyse(rawProfile, today = new Date()) {
  const p = normalizeProfile(rawProfile);
  const evaluated = {};
  for (const r of ROUTES) evaluated[r.id] = r.evaluate(p, today);
  const dnv = evaluated[DNV.ROUTE.id];
  const max = maxFit(p);
  // The country you live in is listed only if a verified route there applies to you.
  const routeCountries = new Set(ROUTES.map((r) => r.country));
  const countries = COUNTRIES.filter((c) => c.code !== p.residence || routeCountries.has(c.code))
    .map((c) => {
      const fit = fitFor(c, p);
      const access = accessFor(c.code, p, dnv);
      return { code: c.code, name: country(c.code) || c.name, fit: { ...fit, label: fitLabel(fit.score, max) }, access };
    })
    .sort((a, b) => b.fit.score - a.fit.score || a.access.rank - b.access.rank || a.name.localeCompare(b.name));

  const options = countries.filter((c) => c.access.rank <= 3).sort((a, b) => a.access.rank - b.access.rank || b.fit.score - a.fit.score);

  let recommended = null;
  if (dnv.status === "likely" || dnv.status === "possible") recommended = { routeId: DNV.ROUTE.id, country: "ES" };

  const plan = recommended
    ? { documents: documentsFor(p, dnv.path), steps: stepsFor(p, dnv), questions: lawyerQuestions(p, dnv) }
    : null;

  return {
    engine: ENGINE_VERSION,
    routeDataVerified: DNV.LAST_VERIFIED,
    assessedOn: dnv.assessedOn,
    countries,
    options,
    routes: evaluated,
    recommended,
    plan,
    freeMovement: isFreeMovementCitizen(p),
  };
}

/* ---------------------------------------------------------------- */
/* 6. Profile normalisation — every answer has a known type and range */
/* ---------------------------------------------------------------- */

const ENUMS = {
  residenceStatus: ["citizen", "permanent", "temporary", "visitor", "irregular"],
  permitType: ["work", "study", "non_lucrative", "other"],
  work: ["remote_employee", "remote_freelancer", "business_owner", "local_employee", "retired", "student", "not_working"],
  employerLocation: ["abroad", "spain", "unknown"],
  owns100: ["yes", "no"],
  companyAge: ["yes", "no", "unknown"],
  qualification: ["degree", "experience", "neither"],
  regulatedProfession: ["no", "yes", "unknown"],
  criminal: ["none", "yes", "unsure"],
  spainTaxResident5y: ["no", "yes", "unknown"],
  familyEU: ["no", "eu", "es"],
  remoteOnly: ["yes", "no", "unsure"],
  remoteAllowed: ["yes", "no", "unsure"],
  insurance: ["ss", "private", "none", "unsure"],
  socialSecurity: ["employer", "certificate", "reta", "none", "unsure"],
  climate: ["warm", "mild", "cold", "any"],
  timeline: ["0-3", "3-6", "6-12", "12+"],
};
const INTS = { age: [16, 100], spanishShare: [0, 100], relationshipMonths: [0, 600], income: [0, 10_000_000], savings: [0, 1_000_000_000], children: [0, 15], adultChildren: [0, 10], parents: [0, 4] };
const ISO2 = /^[A-Z]{2}$/;
const ISO_SET = new Set(ISO_CODES);

// Returns { value, error } for one integer answer; error is a message for the form.
export function checkInt(key, v) {
  if (v === "" || v == null) return { value: null };
  const n = Number(v);
  const [lo, hi] = INTS[key];
  if (!Number.isFinite(n) || !Number.isInteger(n)) return { value: null, error: t("err.int", "Enter a whole number.") };
  if (n < lo || n > hi) return { value: null, error: t("err.range", "Enter a number from {lo} to {hi}.", { lo, hi }) };
  return { value: n };
}

export function normalizeProfile(raw) {
  const p = raw && typeof raw === "object" ? raw : {};
  const out = {};
  const code = (c) => (typeof c === "string" && ISO2.test(c.toUpperCase()) && ISO_SET.has(c.toUpperCase()) ? c.toUpperCase() : null);
  const cits = Array.isArray(p.citizenships) ? p.citizenships.map(code).filter(Boolean) : [];
  out.citizenships = [...new Set(cits)].slice(0, 2);
  out.residence = code(p.residence);
  for (const [k, vals] of Object.entries(ENUMS)) out[k] = vals.includes(p[k]) ? p[k] : null;
  for (const k of Object.keys(INTS)) out[k] = checkInt(k, p[k]).value;
  out.children = out.children ?? 0; out.adultChildren = out.adultChildren ?? 0; out.parents = out.parents ?? 0;
  out.partner = p.partner === true;
  if (!out.partner) out.familyEU = null;
  out.filingDate = typeof p.filingDate === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(p.filingDate) ? p.filingDate : null;
  out.languages = Array.isArray(p.languages) ? p.languages.filter((l) => typeof l === "string" && /^[a-z]{2}$/.test(l)).slice(0, 20) : [];
  const pr = p.priorities && typeof p.priorities === "object" ? p.priorities : {};
  out.priorities = { safety: pr.safety === true, cost: pr.cost === true, eu: pr.eu === true, english: pr.english === true };
  out.climate = out.climate || "any";
  if (out.residenceStatus !== "temporary") out.permitType = null;
  return out;
}

/* ---------------------------------------------------------------- */
/* 7. Material facts — a change requires new legal review           */
/* ---------------------------------------------------------------- */

export const MATERIAL_FIELDS = [
  "age", "citizenships", "residence", "residenceStatus", "permitType", "work", "employerLocation",
  "spanishShare", "relationshipMonths", "owns100", "companyAge", "qualification", "regulatedProfession",
  "income", "savings", "partner", "children", "parents", "criminal", "spainTaxResident5y",
];
// Added later: included in the hash only when answered, so older cases keep their hash.
const OPTIONAL_MATERIAL = ["familyEU", "adultChildren", "remoteOnly", "remoteAllowed", "insurance", "socialSecurity", "filingDate"];
export const ALL_MATERIAL_FIELDS = [...MATERIAL_FIELDS, ...OPTIONAL_MATERIAL];

export function materialFacts(raw) {
  const p = normalizeProfile(raw);
  const out = {};
  for (const k of MATERIAL_FIELDS) {
    let v = p[k];
    if (Array.isArray(v)) v = [...v].sort();
    if (v === "" || v === undefined) v = null;
    out[k] = v;
  }
  for (const k of OPTIONAL_MATERIAL) if (p[k] != null && p[k] !== "" && p[k] !== "no" && p[k] !== 0) out[k] = p[k];
  return out;
}

// Small deterministic hash (FNV-1a, 32-bit) — enough to detect changes, not a security control.
export function factsHash(p) {
  const s = JSON.stringify(materialFacts(p));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

/* ---------------------------------------------------------------- */
/* 8. Route registry — verified routes, one entry per route         */
/* ---------------------------------------------------------------- */
// To add a route: a data module (requirements, sources, versioned values) plus an evaluate(p, date).
// See docs/data/route-format.md.
export const ROUTES = [
  { id: DNV.ROUTE.id, country: DNV.ROUTE.country, status: "verified", verified: DNV.LAST_VERIFIED, data: DNV, evaluate: evaluateSpainDNV },
];
