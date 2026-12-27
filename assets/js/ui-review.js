// Reviewer workspace — DEMO. Works on cases stored in this browser or opened from a case file.
import { analyse, MATERIAL_FIELDS, materialFacts } from "./engine.js";
import * as DNV from "./data/route-es-dnv.js";
import { esc, regionName, fmtDate } from "./common.js";
import { getCase, listCases, saveCase, exportCase, importCase, readFileAsJSON, reviewState, REVIEW_LABEL } from "./store.js";

const root = document.getElementById("review-root");
const REQ = Object.fromEntries(DNV.ROUTE.requirements.map((r) => [r.id, r.title]));
const LABELS = {
  age: "Age", citizenships: "Citizenship", residence: "Lives in", residenceStatus: "Status there", permitType: "Permit type",
  work: "Work", employerLocation: "Employer location", spanishShare: "Spanish clients (%)", relationshipMonths: "Months with employer/clients",
  owns100: "Sole owner or controls company", companyAge: "Company ≥ 1 year", qualification: "Qualification", regulatedProfession: "Regulated profession",
  income: "Gross monthly income (€)", savings: "Savings (€)", partner: "Partner", familyEU: "Partner is EU/EEA/Swiss or Spanish citizen", children: "Children", parents: "Dependent parents",
  criminal: "Criminal record", spainTaxResident5y: "Spanish tax resident (5y)",
};
const VALUES = {
  citizen: "Citizen", permanent: "Permanent resident", temporary: "Temporary permit", visitor: "Visitor", irregular: "No valid status",
  work: "Work permit", study: "Student", non_lucrative: "Non-lucrative", other: "Other",
  remote_employee: "Remote employee", remote_freelancer: "Remote freelancer", business_owner: "Company owner (remote)",
  local_employee: "Local employee", retired: "Retired / passive income", student: "Student", not_working: "Not working",
  abroad: "Outside Spain", spain: "In Spain", unknown: "Not sure", yes: "Yes", no: "No", none: "None declared", unsure: "Not sure",
  degree: "Degree", experience: "3+ years' experience", neither: "Neither",
  eu: "Yes — EU/EEA/Swiss", es: "Yes — Spanish",
};
const show = (k, v) => v == null ? "—" : typeof v === "string" && VALUES[v] && !["residence"].includes(k) ? VALUES[v] : k === "citizenships" ? v.map(regionName).join(", ") : k === "residence" ? regionName(v) : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);
const now = () => new Date().toISOString();
const log = (c, event) => c.review.history.push({ at: now(), event });

function list(selected) {
  const cases = listCases();
  return `
  <div class="panel tight">
    <h3>Cases in this browser</h3>
    ${cases.length ? `<ul class="plain" style="padding-left:0;list-style:none">${cases.map((c) => { const [cls, lab] = REVIEW_LABEL[reviewState(c)]; return `<li style="padding:8px 0;border-bottom:1px solid var(--line)"><a href="/review?id=${esc(c.id)}"${c.id === selected ? ' aria-current="true" style="font-weight:700"' : ""}>${esc(c.id)}</a> <span class="chip ${cls}">${lab}</span></li>`; }).join("")}</ul>` : `<p class="muted">No cases yet. A client creates one at <a href="/start">/start</a>, or open a case file.</p>`}
    <label class="btn ghost" for="import-file" style="margin-top:12px">Open a case file</label>
    <input type="file" id="import-file" accept="application/json,.json" class="hidden">
    <p class="error hidden" id="import-error"></p>
  </div>`;
}

function detail(c) {
  const a = analyse(c.profile);
  const dnv = a.routes[DNV.ROUTE.id];
  const st = reviewState(c);
  const [cls, lab] = REVIEW_LABEL[st];
  const facts = materialFacts(c.profile);
  const r = c.review;
  return `
  <div class="panel">
    <p class="eyebrow">Case ${esc(c.id)} · version ${c.version}</p>
    <h2>${esc((c.profile.citizenships || []).map(regionName).join(" / "))} → ${a.recommended ? "Spain (remote work permit)" : "no verified route"}</h2>
    <p><span class="chip ${cls}">${lab}</span> <span class="chip neutral">Automated result: ${esc(dnv.status.replace("_", " "))}</span></p>
    ${st === "needs_rereview" ? `<div class="notice warn"><p>Material facts changed since version ${r.approved.version} was approved. Review the current version.</p></div>` : ""}

    <h3 style="margin-top:24px">Material facts <span class="muted small">(changing any of these requires a new review)</span></h3>
    <div class="table-wrap"><table><tbody>${MATERIAL_FIELDS.map((k) => `<tr><th>${esc(LABELS[k] || k)}</th><td>${esc(show(k, facts[k]))}</td></tr>`).join("")}</tbody></table></div>

    <h3 style="margin-top:24px">Automated preliminary analysis</h3>
    <ul class="checks">${dnv.checks.map((ch) => `<li><span class="ico ${ch.status}">${{ met: "✓", not_met: "✕", unknown: "?", na: "–" }[ch.status]}</span><div><div class="t">${esc(REQ[ch.id] || ch.id)}</div><div class="d">${esc(ch.note)}</div></div></li>`).join("")}</ul>

    ${r.clarifications.length ? `<h3 style="margin-top:24px">Clarifications</h3><ul class="plain">${r.clarifications.map((q) => `<li><strong>Q:</strong> ${esc(q.question)}<br>${q.answer ? `<strong>A:</strong> ${esc(q.answer)} <span class="muted small">(${fmtDate(q.answeredAt)})</span>` : '<span class="muted">Waiting for the client.</span>'}</li>`).join("")}</ul>` : ""}
    ${r.corrections.length ? `<h3>Corrections</h3><ul class="plain">${r.corrections.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul>` : ""}

    <h3 style="margin-top:24px">Reviewer actions</h3>
    <div class="field"><label for="rev-name">Reviewer name</label><input id="rev-name" type="text" value="Demo reviewer"></div>
    <div class="field"><label for="correction">Correction or note to the client</label><textarea id="correction"></textarea><button class="btn ghost" id="add-correction" style="margin-top:8px">Add correction</button></div>
    <div class="field"><label for="question">Ask the client for clarification</label><textarea id="question"></textarea><button class="btn ghost" id="ask" style="margin-top:8px">Send question</button></div>
    <div class="field"><label for="statement">Approval statement for version ${c.version}</label><textarea id="statement">I have reviewed version ${c.version} of this case and the plan is appropriate based on the facts provided.</textarea>
      <button class="btn" id="approve" style="margin-top:8px"${st === "approved" || r.clarifications.some((q) => !q.answer) ? " disabled" : ""}>Approve version ${c.version} (demo)</button>
      ${r.clarifications.some((q) => !q.answer) ? '<p class="small muted">Approval is available once the client has answered all questions.</p>' : ""}</div>
    <div class="actions"><button class="btn ghost" id="export">Download reviewed case file</button></div>
    <p class="small muted">To return the review to a client on another device, download the reviewed case file and send it to them; they open it on their case page.</p>

    <h3 style="margin-top:24px">History</h3>
    <ul class="plain small">${r.history.length ? r.history.slice().reverse().map((h) => `<li>${fmtDate(h.at)} — ${esc(h.event)}</li>`).join("") : "<li>No events yet.</li>"}</ul>
  </div>`;
}

function render(id) {
  const c = id ? getCase(id) : null;
  root.innerHTML = `<div class="review-grid">${list(id)}<div>${c ? detail(c) : `<div class="panel"><h2>Select a case</h2><p class="muted">Choose a case on the left or open a case file sent by a client.</p></div>`}</div></div>`;
  bindImport();
  if (!c) return;
  const name = () => document.getElementById("rev-name").value.trim() || "Demo reviewer";
  document.getElementById("add-correction").onclick = () => {
    const t = document.getElementById("correction").value.trim(); if (!t) return;
    c.review.corrections.push({ at: now(), text: t, by: name() }); log(c, `Correction added by ${name()}.`); saveCase(c); render(c.id);
  };
  document.getElementById("ask").onclick = () => {
    const t = document.getElementById("question").value.trim(); if (!t) return;
    c.review.clarifications.push({ id: "q" + Date.now().toString(36), at: now(), question: t });
    c.review.status = "clarification"; log(c, `${name()} asked the client for clarification.`); saveCase(c); render(c.id);
  };
  document.getElementById("approve").onclick = () => {
    const s = document.getElementById("statement").value.trim(); if (!s) return;
    c.review.approved = { version: c.version, factsHash: c.factsHash, at: now(), reviewer: name() + " (DEMO)", statement: s, demo: true };
    c.review.status = "approved"; log(c, `Version ${c.version} approved by ${name()} (demo).`); saveCase(c); render(c.id);
  };
  document.getElementById("export").onclick = () => exportCase(c);
}

function bindImport() {
  const input = document.getElementById("import-file");
  input.addEventListener("change", async () => {
    try {
      const obj = await readFileAsJSON(input.files[0]);
      const { case: c } = importCase(obj);
      history.replaceState(null, "", "/review?id=" + encodeURIComponent(c.id));
      render(c.id);
    } catch (e) {
      const err = document.getElementById("import-error"); err.textContent = e.message; err.classList.remove("hidden");
    }
  });
}

render(new URLSearchParams(location.search).get("id"));
