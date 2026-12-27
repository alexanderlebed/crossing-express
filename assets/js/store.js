// Case storage — in this browser only (localStorage). Nothing is sent to a server.
// Every case read from storage or from a file goes through sanitizeCase(): unknown fields are
// dropped, types and ranges are enforced, and the facts hash is recomputed — never trusted.
import { factsHash, normalizeProfile, materialFacts, ENGINE_VERSION, RULES_VERSION } from "./engine.js";
import { t } from "./i18n.js";

const KEY = "crossing.cases.v1";
const DRAFT = "crossing.draft.v1";
export const SCHEMA = "crossing-case/1.0";
const ID_RE = /^CX-[A-Z0-9]{4,12}$/;
const REQ_STATUSES = ["met", "not_met", "unknown"];
export const REVIEW_STATUSES = ["none", "requested", "clarification", "returned"];

/* ---------------- sanitising ---------------- */
const str = (v, max = 2000) => (typeof v === "string" ? v.slice(0, max) : "");
const iso = (v) => (typeof v === "string" && !isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
const hash = (v) => (typeof v === "string" && /^[0-9a-f]{8}$/.test(v) ? v : null);
const arr = (v, max = 200) => (Array.isArray(v) ? v.slice(0, max) : []);
const reqId = (v) => (typeof v === "string" && /^[a-z][a-z0-9-]{1,40}$/.test(v) ? v : null);

function sanitizeApproval(a, imported) {
  if (!a || typeof a !== "object") return null;
  const h = hash(a.factsHash);
  if (!h) return null;
  return {
    version: int(a.version, 1, 100000, 1),
    factsHash: h,
    at: iso(a.at),
    reviewer: str(a.reviewer, 80) || "Demo reviewer",
    statement: str(a.statement, 1000),
    rules: str(a.rules, 40) || null,
    demo: true, // there are no real reviewers yet: every approval is a demonstration
  };
}

function sanitizeDecisions(d) {
  const out = {};
  if (!d || typeof d !== "object") return out;
  for (const [k, v] of Object.entries(d).slice(0, 50)) {
    const id = reqId(k);
    if (!id || !v || typeof v !== "object" || !REQ_STATUSES.includes(v.status)) continue;
    const h = hash(v.factsHash);
    if (!h) continue;
    out[id] = { status: v.status, note: str(v.note, 1000), by: str(v.by, 80), at: iso(v.at), factsHash: h, rules: str(v.rules, 40) || null };
  }
  return out;
}

// Each material fact is "declared" by the client until a reviewer records that documents were seen
// ("documented") or that it was checked by a lawyer ("verified"). The record holds the value it was made on,
// so any later change to that fact sends it back to "declared".
export const FACT_STATES = ["declared", "documented", "verified"];
function sanitizeEvidence(e) {
  const out = {};
  if (!e || typeof e !== "object") return out;
  for (const [k, v] of Object.entries(e).slice(0, 60)) {
    if (!/^[a-zA-Z0-9]{1,40}$/.test(k) || !v || typeof v !== "object" || !["documented", "verified"].includes(v.state) || typeof v.value !== "string") continue;
    out[k] = { state: v.state, value: v.value.slice(0, 500), by: str(v.by, 80), at: iso(v.at), note: str(v.note, 500) };
  }
  return out;
}
export const factSnapshot = (c, k) => JSON.stringify(materialFacts(c.profile)[k] ?? c.profile[k] ?? null);
export function factState(c, k) {
  const e = c.review && c.review.evidence && c.review.evidence[k];
  return e && e.value === factSnapshot(c, k) ? e.state : "declared";
}
export function factStateLabel(s) {
  return { declared: t("fact.declared", "Declared by client"), documented: t("fact.documented", "Confirmed by documents (demo)"), verified: t("fact.verified", "Checked by reviewer (demo)") }[s] || s;
}

export function sanitizeReview(r, imported = false) {
  r = r && typeof r === "object" ? r : {};
  return {
    status: imported ? "none" : REVIEW_STATUSES.includes(r.status) ? r.status : "none",
    requestedAt: iso(r.requestedAt),
    clarifications: arr(r.clarifications, 50).filter((q) => q && typeof q === "object").map((q) => ({
      id: /^[a-z0-9]{1,20}$/.test(q.id) ? q.id : "q" + Math.random().toString(36).slice(2, 9),
      at: iso(q.at), question: str(q.question, 1000), answer: q.answer ? str(q.answer, 2000) : null, answeredAt: iso(q.answeredAt),
    })).filter((q) => q.question),
    corrections: arr(r.corrections, 100).filter((x) => x && typeof x === "object").map((x) => ({ at: iso(x.at), text: str(x.text, 2000), by: str(x.by, 80) })).filter((x) => x.text),
    decisions: imported ? {} : sanitizeDecisions(r.decisions),
    evidence: imported ? {} : sanitizeEvidence(r.evidence),
    returnedMessage: str(r.returnedMessage, 2000),
    approved: imported ? null : sanitizeApproval(r.approved, false),
    previousApprovals: imported ? [] : arr(r.previousApprovals, 20).map((a) => sanitizeApproval(a, false)).filter(Boolean),
    history: arr(r.history, 500).filter((h) => h && typeof h === "object").map((h) => ({ at: iso(h.at), event: str(h.event, 300) })).filter((h) => h.event),
  };
}

// Throws for anything that is not a case; returns a clean, self-consistent case otherwise.
export function sanitizeCase(obj, { imported = false } = {}) {
  if (!obj || typeof obj !== "object" || obj.schema !== SCHEMA || typeof obj.id !== "string" || !ID_RE.test(obj.id) || !obj.profile || typeof obj.profile !== "object")
    throw new Error(t("store.notCase", "This is not a Crossing case file."));
  const profile = normalizeProfile(obj.profile);
  const h = factsHash(profile); // recomputed: a hash in the file is never trusted
  const versions = arr(obj.versions, 500).filter((v) => v && typeof v === "object").map((v) => ({ version: int(v.version, 1, 100000, 1), at: iso(v.at), factsHash: hash(v.factsHash) })).filter((v) => v.factsHash);
  let version = int(obj.version, 1, 100000, 1);
  if (hash(obj.factsHash) !== h) {
    // The answers do not match the stored hash (edited outside Crossing): treat them as a new version.
    version = Math.max(version, ...versions.map((v) => v.version), 0) + 1;
    versions.push({ version, at: new Date().toISOString(), factsHash: h });
  }
  const progress = { docs: {}, steps: {} };
  for (const kind of ["docs", "steps"]) {
    const src = obj.progress && obj.progress[kind];
    if (src && typeof src === "object") for (const [k, v] of Object.entries(src).slice(0, 200)) if (/^[a-z0-9-]{1,80}$/.test(k) && v === true) progress[kind][k] = true;
  }
  return {
    schema: SCHEMA, id: obj.id,
    createdAt: iso(obj.createdAt) || new Date().toISOString(), updatedAt: iso(obj.updatedAt) || new Date().toISOString(),
    engine: str(obj.engine, 20) || ENGINE_VERSION,
    profile, factsHash: h, version, versions: versions.length ? versions : [{ version, at: new Date().toISOString(), factsHash: h }],
    progress, review: sanitizeReview(obj.review, imported),
  };
}

/* ---------------- storage ---------------- */
function readAll() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { raw = {}; }
  const out = {};
  for (const v of Object.values(raw && typeof raw === "object" ? raw : {})) {
    try { const c = sanitizeCase(v); out[c.id] = c; } catch { /* skip a damaged entry instead of breaking every page */ }
  }
  return out;
}
function writeAll(all) { localStorage.setItem(KEY, JSON.stringify(all)); }

export function newId() {
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return "CX-" + Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 10).toUpperCase();
}

export function listCases() {
  return Object.values(readAll()).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}
export function getCase(id) { return readAll()[id] || null; }
export function hasCases() { return Object.keys(readAll()).length > 0; }

export function saveCase(c) {
  const clean = sanitizeCase({ ...c, updatedAt: new Date().toISOString() });
  const all = readAll();
  all[clean.id] = clean;
  writeAll(all);
  return clean;
}

export function deleteCase(id) {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { raw = {}; }
  delete raw[id];
  writeAll(raw);
}

// Create or update a case from a profile. A change of material facts creates a new version.
export function upsertFromProfile(profileIn, id) {
  const now = new Date().toISOString();
  const profile = normalizeProfile(profileIn);
  const h = factsHash(profile);
  let c = id ? getCase(id) : null;
  if (!c) {
    c = {
      schema: SCHEMA, id: newId(), createdAt: now, updatedAt: now, engine: ENGINE_VERSION,
      profile, factsHash: h, version: 1, versions: [{ version: 1, at: now, factsHash: h }],
      progress: { docs: {}, steps: {} }, review: sanitizeReview({}),
    };
  } else {
    c.profile = profile;
    c.engine = ENGINE_VERSION;
    if (h !== c.factsHash) {
      c.version += 1;
      c.factsHash = h;
      c.versions.push({ version: c.version, at: now, factsHash: h });
      if (c.review.approved) c.review.history.push({ at: now, event: `Material facts changed (version ${c.version}). The approved plan no longer applies; a new review is required.` });
    }
  }
  return saveCase(c);
}

/* ---------------- review state ---------------- */
// Lawyer decisions count only for the exact facts they were made on.
export function activeDecisions(c) {
  const out = {};
  for (const [k, d] of Object.entries(c.review.decisions || {})) if (d.factsHash === c.factsHash && d.rules === RULES_VERSION) out[k] = d;
  return out;
}

// Combine the automated checks with the reviewer's decisions.
export function effectiveChecks(c, checks) {
  const dec = activeDecisions(c);
  return checks.map((ch) => (dec[ch.id] ? { ...ch, auto: ch.status, status: dec[ch.id].status, decision: dec[ch.id] } : ch));
}

// What stops an approval: open questions, and any requirement not confirmed as met.
export function approvalBlockers(c, checks) {
  const out = [];
  const open = c.review.clarifications.filter((q) => !q.answer).length;
  if (open) out.push({ kind: "questions", count: open });
  for (const ch of effectiveChecks(c, checks)) if (ch.status === "not_met" || ch.status === "unknown") out.push({ kind: "requirement", id: ch.id, status: ch.status });
  return out;
}

export function reviewState(c) {
  const r = c.review || {};
  if (r.approved && r.approved.factsHash === c.factsHash && r.approved.rules === RULES_VERSION) return "approved";
  if (r.approved) return "needs_rereview";
  return REVIEW_STATUSES.includes(r.status) ? r.status : "none";
}

export function reviewLabel(state) {
  const L = {
    none: ["neutral", t("rev.none", "Not reviewed")],
    requested: ["info", t("rev.requested", "Review requested (demo)")],
    clarification: ["warn", t("rev.clarification", "Reviewer asked for clarification (demo)")],
    returned: ["warn", t("rev.returned", "Returned with corrections (demo)")],
    approved: ["demo", t("rev.approved", "Approved in demo — not a lawyer")],
    needs_rereview: ["warn", t("rev.rereview", "Facts or rules changed — new review needed")],
  };
  return L[state] || L.none;
}
// Back-compat for older imports.
export const REVIEW_LABEL = new Proxy({}, { get: (_, k) => reviewLabel(k) });

/* ---------------- drafts ---------------- */
export function saveDraft(d) { localStorage.setItem(DRAFT, JSON.stringify(d)); }
export function loadDraft() { try { const d = JSON.parse(localStorage.getItem(DRAFT)); return d && typeof d === "object" ? normalizeProfile(d) : null; } catch { return null; } }
export function clearDraft() { localStorage.removeItem(DRAFT); }

/* ---------------- files ---------------- */
export function download(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCase(c) { download(`${c.id}.crossing.json`, sanitizeCase(c)); }

// Import: returns {case, merged}. A file never brings approvals, reviewer decisions or a review status:
// those exist only where the review happened. The local review stays as it is.
export function importCase(obj) {
  const incoming = sanitizeCase(obj, { imported: true });
  const existing = getCase(incoming.id);
  if (!existing) return { case: saveCase(incoming), merged: false };
  if (incoming.version > existing.version) {
    existing.profile = incoming.profile; existing.version = incoming.version;
    existing.factsHash = incoming.factsHash; existing.versions = incoming.versions;
  }
  return { case: saveCase(existing), merged: true };
}

export function readFileAsJSON(file) {
  return new Promise((res, rej) => {
    if (!file) return rej(new Error(t("store.noFile", "No file selected.")));
    if (file.size > 2_000_000) return rej(new Error(t("store.tooLarge", "File is too large.")));
    const r = new FileReader();
    r.onload = () => { try { res(JSON.parse(r.result)); } catch { rej(new Error(t("store.notJson", "The file is not valid JSON."))); } };
    r.onerror = () => rej(new Error(t("store.readError", "Could not read the file.")));
    r.readAsText(file);
  });
}
