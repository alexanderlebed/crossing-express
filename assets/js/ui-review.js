import "./boot.js";
// Reviewer workspace — DEMO. Works on cases stored in this browser or opened from a case file.
// The reviewer decides each requirement; an open obstacle or question blocks approval.
import { analyse, materialFacts, RULES_VERSION } from "./engine.js";
import * as DNV from "./data/route-es-dnv.js";
import { esc } from "./common.js";
import { t, country, shortDate, eur, href } from "./i18n.js";
import { FACT_FIELDS, factLabel, factValue, reqTitle, statusLabel, ICON } from "./labels.js";
import { FACT_STATES, factState, factSnapshot, factStateLabel } from "./store.js";
import {
  getCase, listCases, saveCase, exportCase, importCase, readFileAsJSON, reviewState, reviewLabel,
  effectiveChecks, approvalBlockers, activeDecisions,
} from "./store.js";

const root = document.getElementById("review-root");
const now = () => new Date().toISOString();
const log = (c, event) => c.review.history.push({ at: now(), event });

function list(selected) {
  const cases = listCases();
  return `
  <div class="panel tight">
    <h3>${t("rv.cases", "Cases in this browser")}</h3>
    ${cases.length ? `<ul class="plain" style="padding-left:0;list-style:none">${cases.map((c) => { const [cls, lab] = reviewLabel(reviewState(c)); return `<li style="padding:8px 0;border-bottom:1px solid var(--line)"><a href="${href("/review")}?id=${esc(c.id)}"${c.id === selected ? ' aria-current="true" style="font-weight:700"' : ""}>${esc(c.id)}</a> <span class="chip ${cls}">${esc(lab)}</span></li>`; }).join("")}</ul>` : `<p class="muted">${t("rv.noCases", "No cases yet. A client creates one at /start, or open a case file.")}</p>`}
    <label class="btn ghost" for="import-file" style="margin-top:12px">${t("btn.openFile", "Open a case file")}</label>
    <input type="file" id="import-file" accept="application/json,.json" class="hidden">
    <p class="error hidden" id="import-error"></p>
  </div>`;
}

function decisionRow(ch) {
  const d = ch.decision;
  const sel = (v) => (d && d.status === v ? " selected" : "");
  return `<li>
    <span class="ico ${esc(ch.status)}" aria-hidden="true">${ICON[ch.status] || "?"}</span>
    <div style="flex:1">
      <div class="t">${esc(reqTitle(ch.id))}</div>
      <div class="d">${t("rv.auto", "Automated")}: <strong>${esc(statusLabel(ch.auto || ch.status))}</strong> — ${esc(ch.note)}</div>
      ${d ? `<div class="d"><span class="chip demo">DEMO</span> ${t("rv.decided", "Reviewer")}: <strong>${esc(statusLabel(d.status))}</strong>${d.note ? ` — ${esc(d.note)}` : ""} <span class="muted small">(${esc(d.by)}, ${shortDate(d.at)})</span></div>` : ""}
      ${ch.status === "na" ? "" : `<div class="decide">
        <label class="small" for="dec-${esc(ch.id)}">${t("rv.yourDecision", "Your decision")}</label>
        <select id="dec-${esc(ch.id)}" data-dec="${esc(ch.id)}">
          <option value="">${t("rv.keepAuto", "Keep the automated result")}</option>
          <option value="met"${sel("met")}>${t("rv.setMet", "Confirmed — met")}</option>
          <option value="not_met"${sel("not_met")}>${t("rv.setNotMet", "Not met — obstacle")}</option>
          <option value="unknown"${sel("unknown")}>${t("rv.setUnknown", "Needs more information")}</option>
        </select>
        <input type="text" data-dec-note="${esc(ch.id)}" placeholder="${esc(t("rv.reason", "Reason (shown to the client)"))}" value="${esc(d ? d.note : "")}" maxlength="1000">
      </div>`}
    </div></li>`;
}

function blockersText(blockers) {
  return blockers.map((b) => b.kind === "questions"
    ? t("rv.blk.questions", "{n} question(s) to the client are not answered yet", { n: b.count })
    : `${reqTitle(b.id)}: ${statusLabel(b.status)}`).map((s) => `<li>${esc(s)}</li>`).join("");
}

function detail(c) {
  const a = analyse(c.profile);
  const dnv = a.routes[DNV.ROUTE.id];
  const st = reviewState(c);
  const [cls, lab] = reviewLabel(st);
  const facts = materialFacts(c.profile);
  const r = c.review;
  const checks = effectiveChecks(c, dnv.checks);
  const na = dnv.status === "not_applicable";
  const blockers = na ? [] : approvalBlockers(c, dnv.checks);
  const th = dnv.thresholds;
  return `
  <div class="panel">
    <p class="eyebrow">${t("rv.case", "Case")} ${esc(c.id)} · ${t("rv.version", "version")} ${c.version}</p>
    <h2>${esc((c.profile.citizenships || []).map(country).join(" / ") || "—")} → ${a.recommended ? t("rv.toSpain", "Spain (remote work permit)") : t("rv.noRoute", "no verified route")}</h2>
    <p><span class="chip ${cls}">${esc(lab)}</span> <span class="chip neutral">${t("rv.autoResult", "Automated result")}: ${esc({ likely: t("case.appears", "Appears to qualify"), possible: t("case.may", "May qualify"), not_eligible: t("case.notYet.h", "On these answers, you do not qualify yet"), not_applicable: t("case.notNeeded", "You do not need this permit") }[dnv.status] || dnv.status)}</span></p>
    ${st === "needs_rereview" ? `<div class="notice warn"><p>${t("rv.rereview", "Material facts changed since version {v} was approved. Review the current version.", { v: r.approved.version })}</p></div>` : ""}

    <h3 style="margin-top:24px">${t("rv.facts", "Material facts")} <span class="muted small">${t("rv.factsNote", "(changing any of these requires a new review)")}</span></h3>
    <div class="table-wrap"><table><thead><tr><th>${t("rv.fact", "Fact")}</th><th>${t("rv.value", "Client's answer")}</th><th>${t("rv.evidence", "Evidence")}</th></tr></thead><tbody>${FACT_FIELDS.map((k) => { const s = factState(c, k); return `<tr><th>${esc(factLabel(k))}</th><td>${esc(factValue(k, k in facts ? facts[k] : c.profile[k]))}</td><td><select data-ev="${esc(k)}" aria-label="${esc(t("rv.evidence", "Evidence") + ": " + factLabel(k))}">${FACT_STATES.map((x) => `<option value="${x}"${x === s ? " selected" : ""}>${esc(factStateLabel(x))}</option>`).join("")}</select></td></tr>`; }).join("")}</tbody></table></div>
    <button class="btn ghost" id="save-evidence" style="margin-top:8px">${t("rv.saveEvidence", "Save evidence")}</button>
    <p class="small muted">${t("rv.threshold", "Income threshold for this household on {d}: {min} per month.", { d: shortDate(dnv.assessedOn), min: eur(th.monthly) })}${th.next ? " " + t("rv.thresholdNext", "From {d}: {n}.", { d: shortDate(th.next.from), n: eur(th.next.monthly) }) : ""}</p>

    <h3 style="margin-top:24px">${t("rv.requirements", "Requirements — automated result and your decision")}</h3>
    <ul class="checks review-checks">${checks.map(decisionRow).join("")}</ul>
    ${na ? "" : `<button class="btn secondary" id="save-decisions">${t("rv.saveDecisions", "Save decisions")}</button>`}

    ${r.clarifications.length ? `<h3 style="margin-top:24px">${t("rv.clarifications", "Questions to the client")}</h3><ul class="plain">${r.clarifications.map((q) => `<li><strong>Q:</strong> ${esc(q.question)}<br>${q.answer ? `<strong>A:</strong> ${esc(q.answer)} <span class="muted small">(${shortDate(q.answeredAt)})</span>` : `<span class="muted">${t("rv.waiting", "Waiting for the client.")}</span>`}</li>`).join("")}</ul>` : ""}
    ${r.corrections.length ? `<h3>${t("rv.corrections", "Corrections")}</h3><ul class="plain">${r.corrections.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul>` : ""}

    <h3 style="margin-top:24px">${t("rv.actions", "Reviewer actions")}</h3>
    <div class="field"><label for="rev-name">${t("rv.name", "Reviewer name")}</label><input id="rev-name" type="text" value="Demo reviewer" maxlength="80"></div>
    <div class="field"><label for="correction">${t("rv.correction", "Correction or note to the client")}</label><textarea id="correction" maxlength="2000"></textarea><button class="btn ghost" id="add-correction" style="margin-top:8px">${t("rv.addCorrection", "Add correction")}</button></div>
    <div class="field"><label for="question">${t("rv.ask", "Ask the client for clarification")}</label><textarea id="question" maxlength="1000"></textarea><button class="btn ghost" id="ask" style="margin-top:8px">${t("rv.send", "Send question")}</button></div>
    <div class="field"><label for="return-msg">${t("rv.return", "Return the case to the client")}</label><textarea id="return-msg" maxlength="2000" placeholder="${esc(t("rv.returnPh", "What the client must fix or provide"))}"></textarea><button class="btn ghost" id="return" style="margin-top:8px">${t("rv.returnBtn", "Return to client")}</button></div>
    ${na ? `<p class="muted">${t("rv.naNote", "The route does not apply to this client, so there is nothing to approve.")}</p>` : `
    <div class="field"><label for="statement">${t("rv.statement", "Approval statement for version {v}", { v: c.version })}</label><textarea id="statement" maxlength="1000">${esc(t("rv.statementDefault", "I have reviewed version {v} of this case and the plan is appropriate based on the facts provided.", { v: c.version }))}</textarea>
      ${blockers.length ? `<div class="notice warn" style="margin-top:8px"><p><strong>${t("rv.blocked", "Approval is blocked until these are resolved:")}</strong></p><ul class="plain">${blockersText(blockers)}</ul></div>` : ""}
      <button class="btn" id="approve" style="margin-top:8px"${st === "approved" || blockers.length ? " disabled" : ""}>${t("rv.approve", "Approve version {v} (demo)", { v: c.version })}</button></div>`}
    <div class="actions"><button class="btn ghost" id="export">${t("rv.export", "Download reviewed case file")}</button></div>
    <p class="small muted">${t("rv.exportNote", "To return the review to a client on another device, download the reviewed case file and send it to them; they open it on their case page.")}</p>

    <h3 style="margin-top:24px">${t("rv.history", "History")}</h3>
    <ul class="plain small">${r.history.length ? r.history.slice().reverse().map((h) => `<li>${shortDate(h.at)} — ${esc(h.event)}</li>`).join("") : `<li>${t("rv.noHistory", "No events yet.")}</li>`}</ul>
  </div>`;
}

function render(id) {
  let c = id ? getCase(id) : null;
  root.innerHTML = `<div class="review-grid">${list(id)}<div>${c ? detail(c) : `<div class="panel"><h2>${t("rv.select", "Select a case")}</h2><p class="muted">${t("rv.selectNote", "Choose a case on the left or open a case file sent by a client.")}</p></div>`}</div></div>`;
  bindImport();
  if (!c) return;
  const name = () => document.getElementById("rev-name").value.trim().slice(0, 80) || "Demo reviewer";
  const save = (msg) => { log(c, msg); c = saveCase(c); render(c.id); };
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };

  on("save-decisions", () => {
    const at = now();
    let changed = 0;
    root.querySelectorAll("[data-dec]").forEach((sel) => {
      const rid = sel.dataset.dec;
      const note = root.querySelector(`[data-dec-note="${CSS.escape(rid)}"]`).value.trim();
      const prev = activeDecisions(c)[rid];
      if (!sel.value) { if (prev) { delete c.review.decisions[rid]; changed++; } return; }
      if (prev && prev.status === sel.value && prev.note === note) return;
      c.review.decisions[rid] = { status: sel.value, note, by: name() + " (DEMO)", at, factsHash: c.factsHash, rules: RULES_VERSION };
      changed++;
    });
    if (changed) save(`${name()} recorded ${changed} decision(s) on version ${c.version} (demo).`);
  });
  on("save-evidence", () => {
    let changed = 0;
    c.review.evidence = c.review.evidence || {};
    root.querySelectorAll("[data-ev]").forEach((sel) => {
      const k = sel.dataset.ev;
      if (sel.value === factState(c, k)) return;
      if (sel.value === "declared") delete c.review.evidence[k];
      else c.review.evidence[k] = { state: sel.value, value: factSnapshot(c, k), by: name() + " (DEMO)", at: now() };
      changed++;
    });
    if (changed) save(`${name()} updated evidence for ${changed} fact(s) (demo).`);
  });
  on("add-correction", () => {
    const tx = document.getElementById("correction").value.trim(); if (!tx) return;
    c.review.corrections.push({ at: now(), text: tx, by: name() }); save(`Correction added by ${name()}.`);
  });
  on("ask", () => {
    const tx = document.getElementById("question").value.trim(); if (!tx) return;
    c.review.clarifications.push({ id: "q" + Date.now().toString(36), at: now(), question: tx, answer: null });
    c.review.status = "clarification"; save(`${name()} asked the client for clarification.`);
  });
  on("return", () => {
    const tx = document.getElementById("return-msg").value.trim(); if (!tx) return;
    c.review.status = "returned"; c.review.returnedMessage = tx;
    c.review.corrections.push({ at: now(), text: tx, by: name() });
    save(`Returned to the client by ${name()} (demo).`);
  });
  on("approve", () => {
    const a = analyse(c.profile);
    if (approvalBlockers(c, a.routes[DNV.ROUTE.id].checks).length) return; // checked again at click time
    const s = document.getElementById("statement").value.trim(); if (!s) return;
    c.review.approved = { version: c.version, factsHash: c.factsHash, at: now(), reviewer: name() + " (DEMO)", statement: s, rules: RULES_VERSION, demo: true };
    c.review.status = "none";
    save(`Version ${c.version} approved by ${name()} (demo).`);
  });
  on("export", () => exportCase(c));
}

function bindImport() {
  const input = document.getElementById("import-file");
  input.addEventListener("change", async () => {
    const err = document.getElementById("import-error");
    try {
      const obj = await readFileAsJSON(input.files[0]);
      const { case: c } = importCase(obj);
      location.href = href("/review") + "?id=" + encodeURIComponent(c.id);
    } catch (e) {
      err.textContent = e.message; err.classList.remove("hidden");
    }
    input.value = "";
  });
}

render(new URLSearchParams(location.search).get("id"));
