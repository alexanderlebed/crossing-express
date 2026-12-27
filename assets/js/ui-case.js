import { analyse, familyCount } from "./engine.js";
import * as DNV from "./data/route-es-dnv.js";
import { FACT_SOURCES } from "./data/countries.js";
import { esc, regionName, fmtDate } from "./common.js";
import {
  getCase, listCases, saveCase, deleteCase, exportCase, importCase, readFileAsJSON,
  reviewState, REVIEW_LABEL, download,
} from "./store.js";

const root = document.getElementById("case-root");
const id = new URLSearchParams(location.search).get("id");
const S = DNV.SOURCES;
const REQ = Object.fromEntries(DNV.ROUTE.requirements.map((r) => [r.id, r]));
REQ.switch = { title: "Switching from your current status in Spain", sources: ["faq"] };
REQ["eu-family"] = { title: "Family member of an EU or Spanish citizen", sources: ["law", "faq"] };
REQ.switch = { title: "Switching from your current permit" };
const eur = (n) => "€" + Math.round(n).toLocaleString("en-GB");
const ICON = { met: "✓", not_met: "✕", unknown: "?", na: "–" };
const srcLinks = (keys = []) =>
  keys.filter((k) => S[k]).map((k) => `<a href="${esc(S[k].url)}" target="_blank" rel="noopener">${esc(S[k].short)}</a>`).join(" · ");

/* ------------------------------------------------------------------ */
/* No case selected: list                                              */
/* ------------------------------------------------------------------ */
function renderList() {
  const cases = listCases();
  root.innerHTML = `
    <div class="read">
      <h1>My cases</h1>
      ${cases.length ? `<p class="muted">Saved in this browser.</p>
      <div class="table-wrap"><table><thead><tr><th>Case</th><th>Citizenship</th><th>Updated</th><th>Review</th></tr></thead><tbody>
      ${cases.map((c) => { const [cls, lab] = REVIEW_LABEL[reviewState(c)]; return `<tr><td><a href="/case?id=${esc(c.id)}">${esc(c.id)}</a></td><td>${esc((c.profile.citizenships || []).map(regionName).join(", "))}</td><td>${fmtDate(c.updatedAt)}</td><td><span class="chip ${cls}">${lab}</span></td></tr>`; }).join("")}
      </tbody></table></div>` : `<p class="lead">You have no saved case in this browser yet.</p>`}
      <div class="actions" style="margin-top:24px">
        <a class="btn" href="/start">Start a new case</a>
        <label class="btn ghost" for="import-file">Open a case file</label>
        <input type="file" id="import-file" accept="application/json,.json" class="hidden">
      </div>
      <p class="small muted" style="margin-top:12px">Cases are stored only on this device. To continue on another device, download your case file and open it there.</p>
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
      else location.href = "/case?id=" + encodeURIComponent(c.id);
    } catch (e) {
      err.textContent = e.message; err.classList.remove("hidden");
    }
    input.value = "";
  });
}

/* ------------------------------------------------------------------ */
/* Case                                                                */
/* ------------------------------------------------------------------ */
function verdict(a, dnv, p) {
  if (a.recommended) {
    const cls = dnv.status === "likely" ? "ok" : "warn";
    const lab = dnv.status === "likely" ? "Appears to qualify" : "May qualify";
    return `
      <div class="verdict">
        <p class="eyebrow">Recommended route</p>
        <h2>${esc(DNV.ROUTE.name)}</h2>
        <p><span class="chip ${cls}">${lab}</span> <span class="chip neutral">Preliminary automated check</span></p>
        <p>${esc(dnv.headline)}</p>
        <p class="small muted">Apply ${dnv.path === "inSpain" ? "from inside Spain to the UGE-CE (permit up to 3 years)" : "from abroad at a Spanish consulate (visa up to 1 year, then a 3-year permit from Spain)"}. <a href="/routes/spain-digital-nomad">Read the full route</a>.</p>
      </div>`;
  }
  if (a.freeMovement) {
    const opts = a.options.filter((o) => o.access.kind === "free_movement").slice(0, 4).map((o) => esc(o.name)).join(", ");
    return `
      <div class="verdict">
        <p class="eyebrow">Your situation</p>
        <h2>You can move within the EU without a visa</h2>
        <p>As a citizen of an EU/EEA country or Switzerland, you have the right to live in other EU/EEA countries and Switzerland. Stays over 3 months require work, self-employment, or enough money and health insurance, and usually registration with local authorities.</p>
        ${opts ? `<p>Countries that fit you best with this right: <strong>${opts}</strong>.</p>` : ""}
        <p class="small muted">Crossing has not yet published step-by-step registration plans for EU citizens. Official information: <a href="${esc(S.euFreeMovement.url)}" target="_blank" rel="noopener">Your Europe — residence rights</a>.</p>
      </div>`;
  }
  return `
    <div class="verdict">
      <p class="eyebrow">Your situation</p>
      <h2>We have no verified route for you yet</h2>
      <p>${dnv.status === "not_eligible" ? "Based on your answers, the only route Crossing has verified so far — Spain's permit for international remote workers — does not fit your situation:" : "The only route Crossing has verified so far does not apply to you."}</p>
      ${dnv.obstacles.length ? `<ul class="plain">${dnv.obstacles.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul>` : ""}
      <p>Other legal routes may exist — for example for retirees, students, investors or local job offers — but we have not verified them, and we will not guess. Below are the countries that fit you, with links to their official immigration services.</p>
    </div>`;
}

function accessChip(acc) {
  const map = { citizen: "ok", free_movement: "ok", route: acc.status === "likely" ? "ok" : acc.status === "possible" ? "warn" : "bad", unverified: "neutral" };
  return `<span class="chip ${map[acc.kind]}">${esc(acc.label)}</span>`;
}

function countryRow(c) {
  const acc = c.access;
  return `<details class="country-row">
    <summary><span class="name">${esc(c.name)}</span><span class="chip info">${esc(c.fit.label)}</span>${accessChip(acc)}</summary>
    <div class="why">
      <ul>${c.fit.reasons.map((r) => `<li><span class="${r.sign > 0 ? "plus" : r.sign < 0 ? "minus" : "muted"}">${r.sign > 0 ? "+" : r.sign < 0 ? "−" : "·"}</span> ${esc(r.text)}</li>`).join("")}</ul>
      <p><strong>Legal access:</strong> ${esc(acc.note || "")}
      ${acc.kind === "route" ? ` <a href="/routes/spain-digital-nomad">Route details</a>` : ""}
      ${acc.portal ? ` <a href="${esc(acc.portal)}" target="_blank" rel="noopener">Official immigration site</a>` : ""}
      ${acc.source ? ` <a href="${esc(acc.source.url)}" target="_blank" rel="noopener">Source</a>` : ""}</p>
    </div>
  </details>`;
}

function requirementsSection(dnv, p) {
  if (dnv.status === "not_applicable") return "";
  const th = dnv.thresholds;
  return `
  <section id="requirements">
    <h2>Requirements check — Spain remote work permit</h2>
    <p class="muted">Each requirement checked against your answers. ✓ met · ? needs information or confirmation · ✕ not met.</p>
    <div class="panel tight"><ul class="checks">
      ${dnv.checks.map((ch) => `<li><span class="ico ${ch.status}" aria-label="${ch.status.replace("_", " ")}">${ICON[ch.status]}</span><div><div class="t">${esc((REQ[ch.id] || {}).title || ch.id)}</div><div class="d">${esc(ch.note)}</div>${REQ[ch.id] && REQ[ch.id].sources ? `<div class="src">Source: ${srcLinks(REQ[ch.id].sources)}</div>` : ""}</div></li>`).join("")}
    </ul></div>
    <p class="small muted" style="margin-top:10px">Household of ${1 + familyCount(p)}: minimum ${eur(th.monthly)} gross per month from work (${Math.round(th.share * 100)}% of the ${th.year} monthly minimum wage)${th.next ? `; from ${fmtDate(th.next.from)}: ${eur(th.next.monthly)}` : ""}. Health insurance and Social Security are part of your plan below.</p>
  </section>`;
}

function listWithChecks(items, kind, c) {
  const done = c.progress[kind] || {};
  return `<ul class="todo">${items.map((it, i) => {
    const key = it.id || "s" + i;
    return `<li class="${done[key] ? "done" : ""}"><input type="checkbox" data-kind="${kind}" data-key="${esc(key)}" ${done[key] ? "checked" : ""} aria-label="Mark as done"><div><span class="t">${esc(it.title)}</span>${it.detail ? `<span class="d">${esc(it.detail)}</span>` : ""}${it.sources && it.sources.length ? `<span class="src">Source: ${srcLinks(it.sources)}</span>` : ""}</div></li>`;
  }).join("")}</ul>`;
}

function reviewSection(c, a) {
  const st = reviewState(c);
  const [cls, lab] = REVIEW_LABEL[st];
  const r = c.review;
  const openQ = r.clarifications.filter((q) => !q.answer);
  return `
  <section id="review">
    <h2>Legal review</h2>
    <div class="notice demo"><p><span class="chip demo">DEMO</span> Professional review is not live yet. No qualified lawyer is connected to Crossing. You can try the full review workflow in demonstration mode, but nothing here is a legal opinion.</p></div>
    <div class="panel" style="margin-top:16px">
      <p><strong>Status:</strong> <span class="chip ${cls}">${lab}</span> <span class="muted small">Case version ${c.version}</span></p>
      ${st === "approved" ? `<p>Version ${r.approved.version} was approved by <strong>${esc(r.approved.reviewer)}</strong> on ${fmtDate(r.approved.at)}.</p><p class="small">“${esc(r.approved.statement)}”</p>` : ""}
      ${st === "needs_rereview" ? `<p>Your material facts changed after version ${r.approved.version} was approved. The approval does not cover the current version — request a new review.</p>` : ""}
      ${r.corrections.length ? `<h3>Corrections from the reviewer</h3><ul class="plain">${r.corrections.map((x) => `<li>${esc(x.text)} <span class="muted small">(${fmtDate(x.at)})</span></li>`).join("")}</ul>` : ""}
      ${openQ.length ? `<h3>Questions from the reviewer</h3>${openQ.map((q) => `<div class="field"><label for="ans-${esc(q.id)}">${esc(q.question)}</label><textarea id="ans-${esc(q.id)}" data-answer="${esc(q.id)}"></textarea></div>`).join("")}<button class="btn secondary" id="send-answers">Save answers</button>` : ""}
      <div class="actions" style="margin-top:16px">
        ${st === "none" || st === "needs_rereview" ? `<button class="btn" id="request-review">Request review (demo)</button>` : ""}
        <a class="btn ghost" href="/review?id=${esc(c.id)}">Open the reviewer workspace (demo)</a>
      </div>
      <p class="small muted" style="margin-top:12px">When review is live, a licensed immigration lawyer will check your case, correct it, ask questions and approve a specific version of your plan. Any later change to your material facts will require a new review.</p>
    </div>
  </section>`;
}

function agentSection(c) {
  return `
  <section id="agent">
    <h2>Keep going with a personal agent</h2>
    <p>A move takes months: deadlines, appointments, documents that expire, rules that change. A personal AI agent can keep track of this with you — and it stays with you after the move.</p>
    <div class="grid2">
      <div class="panel">
        <h3>Get a personal agent</h3>
        <p>Crossing works with <strong>ZEQ</strong>, a personal agent service. Each ZEQ agent gets a permanent public ID in the <a href="https://aiagentid.org" target="_blank" rel="noopener">AI Agent ID</a> registry.</p>
        <a class="btn secondary" href="https://zeq.mobi/tg" target="_blank" rel="noopener">Create an agent in ZEQ</a>
        <p class="small muted" style="margin-top:10px">Opens ZEQ in Telegram. Crossing does not send ZEQ any of your data. To give your agent this case, use the hand-over on the right.</p>
      </div>
      <div class="panel">
        <h3>Hand this case to your agent</h3>
        <div class="field" style="margin-bottom:12px">
          <label for="aiid">Your agent's ID</label>
          <input id="aiid" type="text" placeholder="aiid:00000000000137" autocomplete="off" spellcheck="false">
        </div>
        <button class="btn ghost" id="lookup-agent">Look up agent</button>
        <div id="agent-result" class="small" style="margin-top:12px"></div>
      </div>
    </div>
    <p class="small muted" style="margin-top:12px">Direct transfer to ZEQ is not available yet: you download the hand-over file and send it to your agent yourself. Looking up an ID sends only that ID to aiagentid.org.</p>
  </section>`;
}

function printPlan(c, a, dnv) {
  const p = c.profile;
  const steps = a.plan ? a.plan.steps : [];
  return `
  <div class="print-only">
    <h1>Relocation plan — ${esc(c.id)}</h1>
    <p>${esc((p.citizenships || []).map(regionName).join(" / "))} citizen living in ${esc(regionName(p.residence || ""))} · household of ${1 + familyCount(p)} · version ${c.version} · ${fmtDate(c.updatedAt)} · route data checked ${fmtDate(DNV.LAST_VERIFIED)}</p>
    <p><strong>${a.recommended ? `Recommended route: ${esc(DNV.ROUTE.name)} — ${dnv.status === "likely" ? "appears to qualify" : "may qualify"} (preliminary, not legal advice).` : a.freeMovement ? "EU free movement applies; no permit needed for EU/EEA/Swiss destinations." : "No verified route fits this case yet."}</strong> Legal review: ${esc(REVIEW_LABEL[reviewState(c)][1])}.</p>
    <div class="print-plan">
      <div>
        <h2>Requirements</h2>
        <ul>${dnv.checks.map((ch) => `<li>${ICON[ch.status]} ${esc((REQ[ch.id] || {}).title || ch.id)}</li>`).join("")}</ul>
        ${dnv.missing.length ? `<h2>Missing information</h2><ul>${dnv.missing.map((m) => `<li>${esc(m.question)}</li>`).join("")}</ul>` : ""}
        ${a.plan ? `<h2>Questions for a lawyer</h2><ul>${a.plan.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>` : ""}
      </div>
      <div>
        ${steps.length ? `<h2>Steps</h2><ol>${steps.map((s) => `<li>${esc(s.title)}</li>`).join("")}</ol>` : ""}
        ${a.plan ? `<h2>Documents</h2><ul>${a.plan.documents.map((d) => `<li>${esc(d.title.split(" — ")[0].split(" (")[0])}</li>`).join("")}</ul>` : ""}
      </div>
    </div>
    <p style="margin-top:6pt">Sources: boe.es (Ley 14/2013) · inclusion.gob.es (UGE-CE) · exteriores.gob.es · BOE RD 126/2026 · agenciatributaria.gob.es. Generated by Crossing (crossing.express). Automated preliminary information — not legal advice.</p>
  </div>`;
}

function render(c) {
  const p = c.profile;
  const a = analyse(p);
  const dnv = a.routes[DNV.ROUTE.id];
  const [rcls, rlab] = REVIEW_LABEL[reviewState(c)];
  const docCount = a.plan ? a.plan.documents.length : 0;
  const stepCount = a.plan ? a.plan.steps.length : 0;
  const docsDone = a.plan ? a.plan.documents.filter((d) => c.progress.docs[d.id]).length : 0;
  const stepsDone = a.plan ? a.plan.steps.filter((s) => c.progress.steps[s.id]).length : 0;
  const topFit = a.countries.slice(0, 8);
  const restFit = a.countries.slice(8);

  document.title = `Case ${c.id} — Crossing`;
  root.innerHTML = `
  <div class="screen-only">
    <div class="case-head">
      <div>
        <p class="eyebrow">Your case · ${esc(c.id)}</p>
        <h1 style="margin:0">${esc((p.citizenships || []).map(regionName).join(" / "))} → ${a.recommended ? "Spain" : "your options"}</h1>
        <p class="meta">Version ${c.version} · updated ${fmtDate(c.updatedAt)} · <span class="chip ${rcls}">${rlab}</span>${a.plan ? ` · documents ${docsDone}/${docCount} · steps ${stepsDone}/${stepCount}` : ""}</p>
      </div>
      <div class="actions no-print">
        <a class="btn ghost" href="/start?id=${esc(c.id)}">Edit answers</a>
        <button class="btn ghost" id="print">Save as PDF</button>
        <button class="btn ghost" id="export">Download case file</button>
      </div>
    </div>

    <section>${verdict(a, dnv, p)}</section>

    <nav aria-label="On this page"><ul class="toc no-print">
      <li><a href="#countries">Countries</a></li>
      ${dnv.status !== "not_applicable" ? '<li><a href="#requirements">Requirements</a></li>' : ""}
      ${a.plan ? '<li><a href="#documents">Documents</a></li><li><a href="#plan">Plan</a></li><li><a href="#lawyer">Lawyer questions</a></li>' : ""}
      <li><a href="#review">Legal review</a></li><li><a href="#agent">Personal agent</a></li><li><a href="#sources">Sources</a></li>
    </ul></nav>

    <section id="countries" style="margin-top:40px">
      <h2>Where you could go</h2>
      <p class="muted">Two separate questions: does a country <strong>fit you</strong> (language, climate, safety, costs, EU), and do you have a <strong>legal way</strong> to live there? Open a country to see why.</p>
      ${a.options.length ? `<div class="notice ok" style="margin-bottom:16px"><p><strong>Where you have or may have a legal way to live:</strong> ${a.options.slice(0, 8).map((o) => esc(o.name)).join(", ")}${a.options.length > 8 ? ` and ${a.options.length - 8} more` : ""}.</p></div>` : ""}
      <div class="panel tight">${topFit.map(countryRow).join("")}
        ${restFit.length ? `<details><summary class="small" style="cursor:pointer;padding:12px 4px">Show ${restFit.length} more countries</summary>${restFit.map(countryRow).join("")}</details>` : ""}
      </div>
      <p class="small muted" style="margin-top:10px">Fit uses official data: languages, climate, homicide rate (UNODC/World Bank) and price level (World Bank). <a href="/countries">See the data</a>.</p>
    </section>

    ${requirementsSection(dnv, p)}

    ${dnv.missing.length && dnv.status !== "not_applicable" ? `
    <section id="missing">
      <h2>Missing information</h2>
      <ul class="plain">${dnv.missing.map((m) => `<li>${esc(m.question)}</li>`).join("")}</ul>
      <a class="btn secondary" href="/start?id=${esc(c.id)}">Complete my answers</a>
    </section>` : ""}

    ${dnv.obstacles.length && a.recommended ? `<section><h2>Possible obstacles</h2><ul class="plain">${dnv.obstacles.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ul></section>` : ""}

    ${a.plan ? `
    <section id="documents">
      <h2>Documents</h2>
      <p class="muted">Tick documents as you get them — your progress is saved in this browser.</p>
      <div class="panel tight">${listWithChecks(a.plan.documents, "docs", c)}</div>
    </section>
    <section id="plan">
      <h2>Your plan</h2>
      <div class="panel tight">${listWithChecks(a.plan.steps, "steps", c)}</div>
    </section>
    <section id="lawyer">
      <h2>Questions for a lawyer</h2>
      <p class="muted">Take these to an immigration lawyer. They come from the gaps and uncertainties in your case.</p>
      <ol class="plain">${a.plan.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>
    </section>` : ""}

    ${reviewSection(c, a)}
    ${agentSection(c)}

    <section id="sources" class="read">
      <h2>Sources</h2>
      <ol class="plain small">${DNV.ROUTE.sourceKeys.map((k) => `<li><a href="${esc(S[k].url)}" target="_blank" rel="noopener">${esc(S[k].title)}</a></li>`).join("")}
        <li><a href="${esc(S.euFreeMovement.url)}" target="_blank" rel="noopener">${esc(S.euFreeMovement.title)}</a></li>
        <li><a href="${esc(FACT_SOURCES.priceLevel.url)}" target="_blank" rel="noopener">${esc(FACT_SOURCES.priceLevel.title)}</a></li>
        <li><a href="${esc(FACT_SOURCES.homicide.url)}" target="_blank" rel="noopener">${esc(FACT_SOURCES.homicide.title)}</a></li>
      </ol>
      <p class="small muted">Route data checked ${fmtDate(DNV.LAST_VERIFIED)}. Engine ${esc(a.engine)}. This is automated, preliminary information, not legal advice, and it does not guarantee any decision by the authorities.</p>
      <p><button class="btn danger" id="delete">Delete this case from this browser</button></p>
    </section>
  </div>
  ${printPlan(c, a, dnv)}`;

  bind(c);
}

function bind(c) {
  root.querySelector("#print").addEventListener("click", () => window.print());
  root.querySelector("#export").addEventListener("click", () => exportCase(c));
  root.querySelector("#delete").addEventListener("click", () => {
    if (confirm("Delete this case from this browser? This cannot be undone unless you downloaded the case file.")) {
      deleteCase(c.id); location.href = "/case";
    }
  });
  root.querySelectorAll("input[data-kind]").forEach((cb) =>
    cb.addEventListener("change", () => {
      c.progress[cb.dataset.kind] = c.progress[cb.dataset.kind] || {};
      c.progress[cb.dataset.kind][cb.dataset.key] = cb.checked;
      cb.closest("li").classList.toggle("done", cb.checked);
      saveCase(c);
    })
  );
  const req = root.querySelector("#request-review");
  if (req) req.addEventListener("click", () => {
    if (c.review.approved) { (c.review.previousApprovals = c.review.previousApprovals || []).push(c.review.approved); c.review.approved = null; }
    c.review.status = "requested";
    c.review.requestedAt = new Date().toISOString();
    c.review.history.push({ at: c.review.requestedAt, event: `Review requested for version ${c.version} (demo).` });
    saveCase(c); render(c);
    document.getElementById("review").scrollIntoView();
  });
  const send = root.querySelector("#send-answers");
  if (send) send.addEventListener("click", () => {
    root.querySelectorAll("[data-answer]").forEach((t) => {
      const q = c.review.clarifications.find((x) => x.id === t.dataset.answer);
      if (q && t.value.trim()) { q.answer = t.value.trim(); q.answeredAt = new Date().toISOString(); }
    });
    if (c.review.clarifications.every((q) => q.answer)) c.review.status = "requested";
    c.review.history.push({ at: new Date().toISOString(), event: "Client answered the reviewer's questions." });
    saveCase(c); render(c);
    document.getElementById("review").scrollIntoView();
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
  if (!m) { out.innerHTML = `<p class="error">Enter an ID like aiid:00000000000137.</p>`; return; }
  const n = m[1].padStart(14, "0");
  out.innerHTML = `<p class="muted">Looking up aiid:${n}…</p>`;
  try {
    const res = await fetch(`https://aiagentid.org/registry/v1/${n}.json`, { credentials: "omit", referrerPolicy: "no-referrer" });
    if (!res.ok) throw new Error(res.status === 404 ? "No agent with this ID." : "The registry did not answer.");
    const rec = await res.json();
    const active = rec.status === undefined || rec.status === "active";
    out.innerHTML = `
      <p><strong>${esc(rec.name || "Unnamed agent")}</strong> — ${esc(rec.kind || "agent")} · <span class="chip ${active ? "ok" : "bad"}">${esc(rec.status || "active")}</span>
      <a href="https://aiagentid.org/registry/v1/${n}.html" target="_blank" rel="noopener">Registry record</a></p>
      ${active ? `
      <label class="choice" style="margin:10px 0"><input type="checkbox" id="consent"> <span>I own this agent and agree to give it my case file: my answers (citizenship, residence, work, income, savings, family, criminal record answer), the analysis, my plan progress and any review notes.</span></label>
      <button class="btn secondary" id="handoff" disabled>Download hand-over file</button>` : `<p class="error">This agent is not active. Hand-over is disabled.</p>`}`;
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
        saveCase(c);
        out.insertAdjacentHTML("beforeend", `<p class="small" style="margin-top:8px">Downloaded. Send the file to your agent (for example, attach it in your ZEQ chat).</p>`);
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
    root.innerHTML = `<div class="read"><h1>Case not found</h1><p>This case is not stored in this browser. Cases are saved only on the device where they were created. If you have the case file, open it here.</p>
      <div class="actions"><label class="btn" for="import-file">Open a case file</label><input type="file" id="import-file" accept="application/json,.json" class="hidden"><a class="btn ghost" href="/start">Start a new case</a></div><p class="error hidden" id="import-error"></p></div>`;
    bindImport();
  } else {
    c.progress = c.progress || { docs: {}, steps: {} };
    render(c);
  }
}
