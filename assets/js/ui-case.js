import "./boot.js";
import { analyse, familyCount, materialFacts } from "./engine.js";
import * as DNV from "./data/route-es-dnv.js";
import { esc } from "./common.js";
import { t, eur, day, shortDate, country, href, locale } from "./i18n.js";
import { REVIEW_LOCALE, LOCALE_INFO } from "./i18n/locales.js";
import { FACT_FIELDS, factLabel, factValue, reqTitle, reqSources, statusLabel, ICON } from "./labels.js";
import {
  getCase, listCases, saveCase, deleteCase, exportCase, importCase, readFileAsJSON,
  reviewState, reviewLabel, download, effectiveChecks, factState, factStateLabel,
} from "./store.js";

const root = document.getElementById("case-root");
const id = new URLSearchParams(location.search).get("id");
const S = DNV.SOURCES;
const srcLinks = (keys = []) =>
  keys.filter((k) => S[k]).map((k) => `<a href="${esc(S[k].url)}" target="_blank" rel="noopener">${esc(S[k].short)}</a>`).join(" · ");

/* ------------------------------------------------------------------ */
/* No case selected: list                                              */
/* ------------------------------------------------------------------ */
function renderList() {
  const cases = listCases();
  root.innerHTML = `
    <div class="read">
      <h1>${t("case.myCases", "My cases")}</h1>
      ${cases.length ? `<p class="muted">${t("case.savedHere", "Saved in this browser.")}</p>
      <div class="table-wrap"><table><thead><tr><th>${t("case.case", "Case")}</th><th>${t("f.citizenships", "Citizenship")}</th><th>${t("case.updated", "Updated")}</th><th>${t("case.review", "Review")}</th></tr></thead><tbody>
      ${cases.map((c) => { const [cls, lab] = reviewLabel(reviewState(c)); return `<tr><td><a href="${href("/case")}?id=${esc(c.id)}">${esc(c.id)}</a></td><td>${esc((c.profile.citizenships || []).map(country).join(", "))}</td><td>${shortDate(c.updatedAt)}</td><td><span class="chip ${cls}">${esc(lab)}</span></td></tr>`; }).join("")}
      </tbody></table></div>` : `<p class="lead">${t("case.none", "You have no saved case in this browser yet.")}</p>`}
      <div class="actions" style="margin-top:24px">
        <a class="btn" href="${href("/start")}">${t("btn.newCase", "Start a new case")}</a>
        <label class="btn ghost" for="import-file">${t("btn.openFile", "Open a case file")}</label>
        <input type="file" id="import-file" accept="application/json,.json" class="hidden">
      </div>
      <p class="small muted" style="margin-top:12px">${t("case.deviceNote", "Cases are stored only on this device. To continue on another device, download your case file and open it there.")}</p>
      <p class="error hidden" id="import-error"></p>
    </div>`;
  bindImport();
}

function bindImport(onDone) {
  const input = document.getElementById("import-file");
  if (!input) return;
  input.addEventListener("change", async () => {
    const err = document.getElementById("import-error");
    try {
      const obj = await readFileAsJSON(input.files[0]);
      const { case: c, merged } = importCase(obj);
      if (onDone) onDone(c, merged);
      else location.href = href("/case") + "?id=" + encodeURIComponent(c.id);
    } catch (e) {
      err.textContent = e.message; err.classList.remove("hidden");
    }
    input.value = "";
  });
}

/* ------------------------------------------------------------------ */
/* Case                                                                */
/* ------------------------------------------------------------------ */
const routeName = () => t("route.es-dnv.name", DNV.ROUTE.name);

// The overall result after the reviewer's decisions: one obstacle → not yet; one open point → may qualify.
function effectiveStatus(dnv, checks) {
  if (!["likely", "possible", "not_eligible"].includes(dnv.status)) return dnv.status;
  if (checks.some((c) => c.status === "not_met")) return "not_eligible";
  if (checks.some((c) => c.status === "unknown")) return "possible";
  return "likely";
}

function verdict(a, dnv, checks) {
  const reviewed = checks.some((c) => c.decision);
  const eff = effectiveStatus(dnv, checks);
  if ((a.recommended || (reviewed && dnv.status === "not_eligible")) && !a.freeMovement && (eff === "likely" || eff === "possible")) {
    dnv = { ...dnv, status: effectiveStatus(dnv, checks) };
    const cls = dnv.status === "likely" ? "ok" : "warn";
    const lab = dnv.status === "likely" ? t("case.appears", "Appears to qualify") : t("case.may", "May qualify");
    return `
      <div class="verdict">
        <p class="eyebrow">${t("case.recommended", "Recommended route")}</p>
        <h2>${esc(routeName())}</h2>
        <p><span class="chip ${cls}">${lab}</span> <span class="chip neutral">${reviewed ? t("case.prelimReviewed", "Automated check with demo reviewer's decisions") : t("case.prelim", "Preliminary automated check")}</span></p>
        <p>${esc(dnv.headline)}</p>
        <p class="small muted">${dnv.path === "inSpain" ? t("case.pathSpain", "Apply from inside Spain to the UGE-CE (permit up to 3 years).") : t("case.pathConsulate", "Apply from abroad at the Spanish consulate for the place where you legally reside (visa up to 1 year, then a 3-year permit from Spain).")} <a href="${href("/routes/spain-digital-nomad")}">${t("case.readRoute", "Read the full route")}</a>.</p>
      </div>`;
  }
  if (a.freeMovement) {
    const opts = a.options.filter((o) => o.access.kind === "free_movement").slice(0, 4).map((o) => esc(o.name)).join(", ");
    return `
      <div class="verdict">
        <p class="eyebrow">${t("case.situation", "Your situation")}</p>
        <h2>${t("case.fm.h", "You can move within the EU without a visa")}</h2>
        <p>${t("case.fm.p", "As a citizen of an EU/EEA country or Switzerland, you have the right to live in other EU/EEA countries and Switzerland. Stays over 3 months require work, self-employment, or enough money and health insurance, and usually registration with local authorities.")}</p>
        ${opts ? `<p>${t("case.fm.best", "Countries that fit you best with this right:")} <strong>${opts}</strong>.</p>` : ""}
        <p class="small muted">${t("case.fm.none", "Crossing has not yet published step-by-step registration plans for EU citizens.")} <a href="${esc(S.euFreeMovement.url)}" target="_blank" rel="noopener">Your Europe</a>.</p>
      </div>`;
  }
  if (dnv.status === "not_applicable") {
    return `<div class="verdict"><p class="eyebrow">${t("case.situation", "Your situation")}</p><h2>${t("case.notNeeded", "You do not need this permit")}</h2><p>${esc(dnv.headline)}</p></div>`;
  }
  const failed = checks.filter((c) => c.status === "not_met");
  return `
    <div class="verdict">
      <p class="eyebrow">${t("case.situation", "Your situation")}</p>
      <h2>${t("case.notYet.h", "On these answers, you do not qualify yet")}</h2>
      <p>${t("case.notYet.p", "These requirements are not met:")}</p>
      <ul class="plain">${failed.length ? failed.map((c) => `<li><strong>${esc(reqTitle(c.id))}.</strong> ${esc(c.decision ? `${t("case.reviewerSays", "Demo reviewer's assessment:")} ${c.decision.note || statusLabel(c.status)}` : c.note)}</li>`).join("") : dnv.obstacles.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul>
      <p>${t("case.notYet.next", "If an answer was wrong, edit it. If your situation can change — a higher income, an employer letter, legal residence where you apply — the result will change with it. A lawyer can tell you whether another route fits you; Crossing does not check other routes yet.")}</p>
          </div>`;
}

function ruleLine(id) {
  const r = DNV.ruleFor(id === "switch" || id === "eu-family" ? "legal-stay" : id);
  if (!r) return "";
  const lab = r.status === "lawyer_reviewed"
    ? t("rule.lawyer", "Rule reviewed by {name} on {d}", { name: r.lawyer.name, d: shortDate(r.lawyer.date) })
    : r.status === "source_checked"
      ? t("rule.source", "Rule matched to the official source on {d} (AI, not a lawyer)", { d: shortDate(r.checked) })
      : t("rule.ai", "Rule prepared by AI, not yet matched line by line to the source");
  return `<div class="src rule-${esc(r.status)}">${esc(lab)}${r.note ? " — " + esc(t("rule.note." + id, r.note)) : ""}</div>`;
}

function checkItem(ch) {
  const d = ch.decision;
  return `<li><span class="ico ${esc(ch.status)}" aria-label="${esc(statusLabel(ch.status))}">${ICON[ch.status] || "?"}</span><div>
    <div class="t">${esc(reqTitle(ch.id))}</div><div class="d">${esc(ch.note)}</div>
    ${d ? `<div class="d"><span class="chip demo">DEMO</span> ${t("case.reviewerSays", "Demo reviewer's assessment:")} <strong>${esc(statusLabel(d.status))}</strong>${d.note ? ` — ${esc(d.note)}` : ""}</div>` : ""}
    ${reqSources(ch.id).length ? `<div class="src">${t("case.source", "Source")}: ${srcLinks(reqSources(ch.id))}</div>` : ""}${ruleLine(ch.id)}</div></li>`;
}

function thresholdLine(dnv, p) {
  const th = dnv.thresholds;
  return t("case.threshold", "Household of {n}: minimum {min} gross per month from work ({pct}% of the monthly minimum wage in force on {d}).", { n: 1 + familyCount(p), min: eur(th.monthly), pct: Math.round(th.share * 100), d: day(dnv.assessedOn) })
    + (th.next ? " " + t("case.thresholdNext", "From {d}: {n}.", { d: day(th.next.from), n: eur(th.next.monthly) }) : "")
    + (p.income != null ? " " + t("case.yourIncome", "Your income: {inc}.", { inc: eur(p.income) }) : "");
}

function requirementsSection(checks, dnv, p) {
  if (dnv.status === "not_applicable") return "";
  return `
  <section id="requirements">
    <h2>${t("case.reqH", "Requirements check — Spain remote work permit")}</h2>
    <p class="muted">${t("case.reqP", "Each requirement checked against your answers. ✓ met · ? needs information or a lawyer · ✕ not met.")}</p>
    <div class="panel tight"><ul class="checks">${checks.map(checkItem).join("")}</ul></div>
    <p class="small muted" style="margin-top:10px">${esc(thresholdLine(dnv, p))}</p>
  </section>`;
}

function listWithChecks(items, kind, c) {
  const done = c.progress[kind] || {};
  return `<ul class="todo">${items.map((it, i) => {
    const key = it.id || "s" + i;
    return `<li class="${done[key] ? "done" : ""}"><input type="checkbox" data-kind="${kind}" data-key="${esc(key)}" ${done[key] ? "checked" : ""} aria-label="${esc(t("case.markDone", "Mark as done"))}"><div><span class="t">${esc(it.title)}</span>${it.detail ? `<span class="d">${esc(it.detail)}</span>` : ""}${it.sources && it.sources.length ? `<span class="src">${t("case.source", "Source")}: ${srcLinks(it.sources)}</span>` : ""}</div></li>`;
  }).join("")}</ul>`;
}

function reviewSection(c) {
  const st = reviewState(c);
  const [cls, lab] = reviewLabel(st);
  const r = c.review;
  const openQ = r.clarifications.filter((q) => !q.answer);
  return `
  <section id="review">
    <h2>${t("case.reviewH", "Legal review")}</h2>
    <div class="notice demo"><p><span class="chip demo">DEMO</span> ${t("case.reviewDemo", "Professional review is not live yet. No qualified lawyer is connected to Crossing. You can try the full review workflow in demonstration mode, but nothing here is a legal opinion.")}</p></div>
    <div class="panel" style="margin-top:16px">
      <p><strong>${t("case.status", "Status:")}</strong> <span class="chip ${cls}">${esc(lab)}</span> <span class="muted small">${t("case.versionN", "Case version {v}", { v: c.version })}</span></p>
      ${st === "approved" ? `<p>${t("case.approvedBy", "Version {v} was approved in demonstration mode by {who} on {d}. This is not a legal opinion.", { v: r.approved.version, who: esc(r.approved.reviewer), d: shortDate(r.approved.at) })}</p><p class="small">“${esc(r.approved.statement)}”</p>` : ""}
      ${st === "needs_rereview" ? `<p>${t("case.rereview", "Your material facts or Crossing's legal rules changed after version {v} was approved. The approval does not cover the current version — request a new review.", { v: r.approved.version })}</p>` : ""}
      ${st === "returned" && r.returnedMessage ? `<div class="notice warn"><p><strong>${t("case.returned", "The reviewer returned your case:")}</strong> ${esc(r.returnedMessage)}</p></div>` : ""}
      ${r.corrections.length ? `<h3>${t("case.corrections", "Corrections from the reviewer")}</h3><ul class="plain">${r.corrections.map((x) => `<li>${esc(x.text)} <span class="muted small">(${shortDate(x.at)})</span></li>`).join("")}</ul>` : ""}
      ${openQ.length ? `<h3>${t("case.questionsH", "Questions from the reviewer")}</h3>${openQ.map((q) => `<div class="field"><label for="ans-${esc(q.id)}">${esc(q.question)}</label><textarea id="ans-${esc(q.id)}" data-answer="${esc(q.id)}" maxlength="2000"></textarea></div>`).join("")}<button class="btn secondary" id="send-answers">${t("case.saveAnswers", "Save answers")}</button>` : ""}
      <div class="actions" style="margin-top:16px">
        ${["none", "needs_rereview", "returned"].includes(st) ? `<button class="btn" id="request-review">${t("case.requestReview", "Request review (demo)")}</button>` : ""}
        <a class="btn ghost" href="${href("/review", REVIEW_LOCALE)}?id=${esc(c.id)}" hreflang="${REVIEW_LOCALE}">${t("case.openWorkspace", "Open the reviewer workspace (demo)")}${locale() !== REVIEW_LOCALE ? ` (${esc(LOCALE_INFO[REVIEW_LOCALE].name)})` : ""}</a>
      </div>
      <p class="small muted" style="margin-top:12px">${t("case.sameCase", "The reviewer sees this same case in Spanish: your answers are stored as codes, not as text, so nothing is lost in translation. Messages you or the reviewer type are shown as written.")}</p>
      <p class="small muted" style="margin-top:12px">${t("case.reviewFuture", "When review is live, a licensed immigration lawyer will check your case, correct it, ask questions and approve a specific version of your plan. Any later change to your material facts will require a new review.")}</p>
    </div>
  </section>`;
}

function agentSection() {
  return `
  <section id="agent">
    <h2>${t("case.agentH", "Keep going with a personal agent")}</h2>
    <p>${t("case.agentP", "A move takes months: deadlines, appointments, documents that expire, rules that change. A personal AI agent can keep track of this with you — and it stays with you after the move.")}</p>
    <div class="grid2">
      <div class="panel">
        <h3>${t("case.agentGet", "Get a personal agent")}</h3>
        <p>${t("case.agentZeq", "Personal agents are provided by ZEQ, a separate product from the same founder as Crossing. Each ZEQ agent gets a permanent public ID in the AI Agent ID registry.")}</p>
        <a class="btn secondary" href="https://zeq.mobi/tg" target="_blank" rel="noopener">${t("case.agentCreate", "Create an agent in ZEQ")}</a>
        <p class="small muted" style="margin-top:10px">${t("case.agentNoData", "Opens ZEQ in Telegram. Crossing does not send ZEQ any of your data. To give your agent this case, use the hand-over on the right.")}</p>
      </div>
      <div class="panel">
        <h3>${t("case.handH", "Hand this case to your agent")}</h3>
        <div class="field" style="margin-bottom:12px">
          <label for="aiid">${t("case.agentId", "Your agent's ID")}</label>
          <input id="aiid" type="text" placeholder="aiid:00000000000137" autocomplete="off" spellcheck="false">
        </div>
        <button class="btn ghost" id="lookup-agent">${t("case.lookup", "Look up agent")}</button>
        <div id="agent-result" class="small" style="margin-top:12px"></div>
      </div>
    </div>
    <p class="small muted" style="margin-top:12px">${t("case.agentManual", "Direct transfer to ZEQ is not available yet: you download the hand-over file and send it to your agent yourself. The registry cannot confirm that an agent belongs to you, so check the ID carefully. Looking up an ID sends only that ID to aiagentid.org.")}</p>
  </section>`;
}

function printPlan(c, a, dnv, checks) {
  const p = c.profile;
  const steps = a.plan ? a.plan.steps : [];
  const facts = materialFacts(p);
  const st = reviewState(c);
  const rows = FACT_FIELDS.filter((k) => k in facts && facts[k] != null && !(Array.isArray(facts[k]) && !facts[k].length));
  return `
  <div class="print-only">
    <h1>${t("pdf.title", "Relocation case")} ${esc(c.id)} — ${t("pdf.version", "version")} ${c.version}</h1>
    <p>${shortDate(c.updatedAt)} · ${t("pdf.routeData", "route data checked")} ${shortDate(DNV.LAST_VERIFIED)} · ${t("pdf.assessed", "assessed for")} ${day(dnv.assessedOn)} · ${t("pdf.review", "legal review")}: ${esc(reviewLabel(st)[1])}</p>
    <p><strong>${(() => { const es = effectiveStatus(dnv, checks); return es === "likely" ? `${esc(routeName())} — ${t("case.appears", "Appears to qualify")}.` : es === "possible" ? `${esc(routeName())} — ${t("case.may", "May qualify")}.` : es === "not_eligible" ? t("case.notYet.h", "On these answers, you do not qualify yet") + "." : esc(dnv.headline); })()}</strong> ${t("pdf.notAdvice", "Automated preliminary information — not legal advice.")}</p>
    <div class="print-plan">
      <div>
        <h2>${t("pdf.facts", "Facts provided")}</h2>
        <table class="print-facts"><tbody>${rows.map((k) => `<tr><th>${esc(factLabel(k))}</th><td>${esc(factValue(k, facts[k]))}</td><td class="muted">${esc(factStateLabel(factState(c, k)))}</td></tr>`).join("")}</tbody></table>
        ${dnv.status !== "not_applicable" ? `<p>${esc(thresholdLine(dnv, p))}</p>` : ""}
        ${a.plan ? `<h2>${t("case.lawyerH", "Questions for a lawyer")}</h2><ul>${a.plan.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>` : ""}
      </div>
      <div>
        <h2>${t("pdf.requirements", "Requirements")}</h2>
        <ul class="print-checks">${checks.map((ch) => `<li>${ICON[ch.status] || "?"} <strong>${esc(reqTitle(ch.id))}</strong> — ${esc(ch.note)}${ch.decision ? ` <em>[${t("pdf.demoReviewer", "demo reviewer")}: ${esc(statusLabel(ch.decision.status))}${ch.decision.note ? " — " + esc(ch.decision.note) : ""}]</em>` : ""}</li>`).join("")}</ul>
        ${steps.length ? `<h2>${t("pdf.steps", "Steps")}</h2><ol>${steps.map((s) => `<li>${esc(s.title)}</li>`).join("")}</ol>` : ""}
        ${a.plan ? `<h2>${t("pdf.documents", "Documents")}</h2><ul>${a.plan.documents.map((d) => `<li>${esc(d.title.split(" — ")[0])}</li>`).join("")}</ul>` : ""}
        <h2>${t("pdf.limits", "What we could not verify")}</h2><ul>${DNV.ROUTE.limits.slice(0, 4).map((l, i) => `<li>${esc(t("limit." + i, l))}</li>`).join("")}</ul>
      </div>
    </div>
    ${st === "approved" ? `<p><strong>DEMO:</strong> ${t("pdf.approvedDemo", "approved in demonstration mode by {who} — not a lawyer, not a legal opinion.", { who: esc(c.review.approved.reviewer) })}</p>` : ""}
    <p style="margin-top:6pt">${t("pdf.sources", "Sources")}: boe.es (Ley 14/2013; RD 126/2026; RD 1013/2026) · inclusion.gob.es (UGE-CE) · exteriores.gob.es · agenciatributaria.gob.es. Crossing — crossing.express.</p>
  </div>`;
}

function render(c) {
  const p = c.profile;
  const a = analyse(p);
  const dnv = a.routes[DNV.ROUTE.id];
  const checks = effectiveChecks(c, dnv.checks);
  const [rcls, rlab] = reviewLabel(reviewState(c));
  const docCount = a.plan ? a.plan.documents.length : 0;
  const stepCount = a.plan ? a.plan.steps.length : 0;
  const docsDone = a.plan ? a.plan.documents.filter((d) => c.progress.docs[d.id]).length : 0;
  const stepsDone = a.plan ? a.plan.steps.filter((s) => c.progress.steps[s.id]).length : 0;

  document.title = `${t("case.case", "Case")} ${c.id} — Crossing`;
  root.innerHTML = `
  <div class="screen-only">
    <div class="case-head">
      <div>
        <p class="eyebrow">${t("case.yourCase", "Your case")} · ${esc(c.id)}</p>
        <h1 style="margin:0">${esc((p.citizenships || []).map(country).join(" / ") || "—")} → ${esc(country("ES"))}</h1>
        <p class="meta">${t("case.versionN", "Case version {v}", { v: c.version })} · ${t("case.updated", "Updated")} ${shortDate(c.updatedAt)} · <span class="chip ${rcls}">${esc(rlab)}</span>${a.plan ? ` · ${t("case.progress", "documents {d}/{dn} · steps {s}/{sn}", { d: docsDone, dn: docCount, s: stepsDone, sn: stepCount })}` : ""}</p>
      </div>
      <div class="actions no-print">
        <a class="btn ghost" href="${href("/start")}?id=${esc(c.id)}">${t("case.edit", "Edit answers")}</a>
        <button class="btn ghost" id="print">${t("case.pdf", "Save as PDF")}</button>
        <button class="btn ghost" id="export">${t("case.download", "Download case file")}</button>
      </div>
    </div>

    <section>${verdict(a, dnv, checks)}</section>

    <nav aria-label="${esc(t("case.onPage", "On this page"))}"><ul class="toc no-print">
      ${dnv.status !== "not_applicable" ? `<li><a href="#requirements">${t("case.tocReq", "Requirements")}</a></li>` : ""}
      ${a.plan ? `<li><a href="#documents">${t("case.tocDocs", "Documents")}</a></li><li><a href="#plan">${t("case.tocPlan", "Plan")}</a></li><li><a href="#lawyer">${t("case.tocLawyer", "Lawyer questions")}</a></li>` : ""}
      <li><a href="#review">${t("case.reviewH", "Legal review")}</a></li><li><a href="#agent">${t("case.tocAgent", "Personal agent")}</a></li><li><a href="#sources">${t("case.tocSources", "Sources")}</a></li>
    </ul></nav>

    <p class="small muted" style="margin-top:24px">${t("case.otherCountries", "Crossing currently checks one route: Spain's residence for international remote workers. Other countries and routes are not verified yet.")} <a href="mailto:hello@crossing.express?subject=Notify%20me%20about%20other%20countries">${t("case.notifyMe", "Tell me when there are more")}</a></p>

    ${requirementsSection(checks, dnv, p)}

    ${dnv.missing.length && dnv.status !== "not_applicable" ? `
    <section id="missing">
      <h2>${t("case.missingH", "Open points")}</h2>
      <ul class="plain">${dnv.missing.map((m) => `<li>${esc(m.question)}</li>`).join("")}</ul>
      <a class="btn secondary" href="${href("/start")}?id=${esc(c.id)}">${t("case.complete", "Complete my answers")}</a>
    </section>` : ""}

    ${dnv.obstacles.length && a.recommended ? `<section><h2>${t("case.obstacles", "Possible obstacles")}</h2><ul class="plain">${dnv.obstacles.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul></section>` : ""}

    ${a.plan ? `
    <section id="documents">
      <h2>${t("case.tocDocs", "Documents")}</h2>
      <p class="muted">${t("case.docsP", "Tick documents as you get them — your progress is saved in this browser.")}</p>
      <div class="panel tight">${listWithChecks(a.plan.documents, "docs", c)}</div>
    </section>
    <section id="plan">
      <h2>${t("case.planH", "Your plan")}</h2>
      <div class="panel tight">${listWithChecks(a.plan.steps, "steps", c)}</div>
    </section>
    <section id="lawyer">
      <h2>${t("case.lawyerH", "Questions for a lawyer")}</h2>
      <p class="muted">${t("case.lawyerP", "Take these to an immigration lawyer. They come from the gaps and uncertainties in your case.")}</p>
      <ol class="plain">${a.plan.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>
    </section>` : ""}

    ${reviewSection(c)}
    ${agentSection()}

    <section id="sources" class="read">
      <h2>${t("case.tocSources", "Sources")}</h2>
      <ol class="plain small">${DNV.ROUTE.sourceKeys.map((k) => `<li><a href="${esc(S[k].url)}" target="_blank" rel="noopener">${esc(S[k].title)}</a></li>`).join("")}
        <li><a href="${esc(S.euFreeMovement.url)}" target="_blank" rel="noopener">${esc(S.euFreeMovement.title)}</a></li>
      </ol>
      <p class="small muted">${t("case.footnote", "Route data checked {d}. Engine {e}. This is automated, preliminary information, not legal advice, and it does not guarantee any decision by the authorities.", { d: shortDate(DNV.LAST_VERIFIED), e: esc(a.engine) })}</p>
      <p><button class="btn danger" id="delete">${t("case.delete", "Delete this case from this browser")}</button></p>
    </section>
  </div>
  ${printPlan(c, a, dnv, checks)}`;

  bind(c);
}

function bind(c) {
  const rerender = (fresh) => { render(fresh); document.getElementById("review").scrollIntoView(); };
  root.querySelector("#print").addEventListener("click", () => window.print());
  root.querySelector("#export").addEventListener("click", () => exportCase(c));
  root.querySelector("#delete").addEventListener("click", () => {
    if (confirm(t("case.confirmDelete", "Delete this case from this browser? This cannot be undone unless you downloaded the case file."))) {
      deleteCase(c.id); location.href = href("/case");
    }
  });
  root.querySelectorAll("input[data-kind]").forEach((cb) =>
    cb.addEventListener("change", () => {
      c.progress[cb.dataset.kind] = c.progress[cb.dataset.kind] || {};
      if (cb.checked) c.progress[cb.dataset.kind][cb.dataset.key] = true; else delete c.progress[cb.dataset.kind][cb.dataset.key];
      cb.closest("li").classList.toggle("done", cb.checked);
      c = saveCase(c);
    })
  );
  const req = root.querySelector("#request-review");
  if (req) req.addEventListener("click", () => {
    if (c.review.approved) { c.review.previousApprovals.push(c.review.approved); c.review.approved = null; }
    c.review.status = "requested";
    c.review.requestedAt = new Date().toISOString();
    c.review.history.push({ at: c.review.requestedAt, event: `Review requested for version ${c.version} (demo).` });
    rerender(saveCase(c));
  });
  const send = root.querySelector("#send-answers");
  if (send) send.addEventListener("click", () => {
    root.querySelectorAll("[data-answer]").forEach((tx) => {
      const q = c.review.clarifications.find((x) => x.id === tx.dataset.answer);
      if (q && tx.value.trim()) { q.answer = tx.value.trim(); q.answeredAt = new Date().toISOString(); }
    });
    if (c.review.clarifications.every((q) => q.answer)) c.review.status = "requested";
    c.review.history.push({ at: new Date().toISOString(), event: "Client answered the reviewer's questions." });
    rerender(saveCase(c));
  });
  root.querySelector("#lookup-agent").addEventListener("click", () => lookupAgent(c));
}

/* ------------------------------------------------------------------ */
/* Agent hand-over (AI Agent ID lookup + consented file)               */
/* ------------------------------------------------------------------ */
async function lookupAgent(c) {
  const out = document.getElementById("agent-result");
  const raw = document.getElementById("aiid").value.trim();
  const m = raw.match(/^(?:aiid:)?(\d{1,14})$/i);
  if (!m) { out.innerHTML = `<p class="error">${t("case.badId", "Enter an ID like aiid:00000000000137.")}</p>`; return; }
  const n = m[1].padStart(14, "0");
  out.innerHTML = `<p class="muted">${t("case.lookingUp", "Looking up")} aiid:${n}…</p>`;
  try {
    const res = await fetch(`https://aiagentid.org/registry/v1/${n}.json`, { credentials: "omit", referrerPolicy: "no-referrer" });
    if (!res.ok) throw new Error(res.status === 404 ? t("case.noAgent", "No agent with this ID.") : t("case.registryDown", "The registry did not answer."));
    const rec = await res.json();
    const active = rec.status === undefined || rec.status === "active";
    out.innerHTML = `
      <p><strong>${esc(rec.name || "—")}</strong> — ${esc(rec.kind || "agent")} · <span class="chip ${active ? "ok" : "bad"}">${esc(rec.status || "active")}</span>
      <a href="https://aiagentid.org/registry/v1/${n}.html" target="_blank" rel="noopener">${t("case.registryRecord", "Registry record")}</a></p>
      ${active ? `
      <label class="choice" style="margin:10px 0"><input type="checkbox" id="consent"> <span>${t("case.consent", "I own this agent and agree to give it my case file: my answers (citizenship, residence, work, income, savings, family, criminal record answer), the analysis, my plan progress and any review notes.")}</span></label>
      <button class="btn secondary" id="handoff" disabled>${t("case.handoffBtn", "Download hand-over file")}</button>` : `<p class="error">${t("case.inactive", "This agent is not active. Hand-over is disabled.")}</p>`}`;
    const consent = document.getElementById("consent");
    if (consent) {
      const btn = document.getElementById("handoff");
      consent.addEventListener("change", () => (btn.disabled = !consent.checked));
      btn.addEventListener("click", () => {
        const now = new Date().toISOString();
        download(`${c.id}.handoff.json`, {
          schema: "crossing-handoff/1.0",
          issuer: { name: "Crossing", aiid: "aiid:00000000000004", url: "https://crossing.express" },
          recipient: { aiid: `aiid:${n}`, did: `did:web:aiagentid.org:agent:${n}`, name: rec.name || null },
          consent: { given_at: now, by: "case owner", scope: ["case.profile", "case.analysis", "case.progress", "case.review"], purpose: "Assist the owner with this relocation case." },
          case: c,
          analysis: analyse(c.profile),
          instructions_for_agent: "This file is the owner's relocation case from Crossing. Help the owner track deadlines, prepare documents and follow the plan. Do not act in the owner's name without their confirmation. Re-check legal requirements against the official sources listed in the case before relying on them.",
        });
        c.review.history.push({ at: now, event: `Hand-over file created for aiid:${n} with the owner's consent.` });
        c = saveCase(c);
        out.insertAdjacentHTML("beforeend", `<p class="small" style="margin-top:8px">${t("case.downloaded", "Downloaded. Send the file to your agent (for example, attach it in your ZEQ chat).")}</p>`);
      });
    }
  } catch (e) {
    out.innerHTML = `<p class="error">${esc(e.message || "Lookup failed.")}</p>`;
  }
}

/* ------------------------------------------------------------------ */
if (!id) renderList();
else {
  const c = getCase(id);
  if (!c) {
    root.innerHTML = `<div class="read"><h1>${t("case.notFound", "Case not found")}</h1><p>${t("case.notFoundP", "This case is not stored in this browser. Cases are saved only on the device where they were created. If you have the case file, open it here.")}</p>
      <div class="actions"><label class="btn" for="import-file">${t("btn.openFile", "Open a case file")}</label><input type="file" id="import-file" accept="application/json,.json" class="hidden"><a class="btn ghost" href="${href("/start")}">${t("btn.newCase", "Start a new case")}</a></div><p class="error hidden" id="import-error"></p></div>`;
    bindImport();
  } else {
    render(c);
  }
}
