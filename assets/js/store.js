// Case storage — in this browser only (localStorage). Nothing is sent to a server.
import { factsHash, ENGINE_VERSION } from "./engine.js";

const KEY = "crossing.cases.v1";
const DRAFT = "crossing.draft.v1";
export const SCHEMA = "crossing-case/1.0";

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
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

export function saveCase(c) {
  const all = readAll();
  c.updatedAt = new Date().toISOString();
  all[c.id] = c;
  writeAll(all);
  return c;
}

export function deleteCase(id) {
  const all = readAll();
  delete all[id];
  writeAll(all);
}

// Create or update a case from a profile. A change of material facts creates a new version.
export function upsertFromProfile(profile, id) {
  const now = new Date().toISOString();
  const hash = factsHash(profile);
  let c = id ? getCase(id) : null;
  if (!c) {
    c = {
      schema: SCHEMA, id: newId(), createdAt: now, updatedAt: now, engine: ENGINE_VERSION,
      profile, factsHash: hash, version: 1, versions: [{ version: 1, at: now, factsHash: hash }],
      progress: { docs: {}, steps: {} },
      review: { status: "none", notes: [], clarifications: [], corrections: [], approved: null, history: [] },
    };
  } else {
    c.profile = profile;
    c.engine = ENGINE_VERSION;
    if (hash !== c.factsHash) {
      c.version += 1;
      c.factsHash = hash;
      c.versions.push({ version: c.version, at: now, factsHash: hash });
      if (c.review.approved) c.review.history.push({ at: now, event: `Material facts changed (version ${c.version}). The approved plan no longer applies; a new review is required.` });
    }
  }
  return saveCase(c);
}

// Review state derived from facts: an approval only covers the exact version it was given for.
export function reviewState(c) {
  const r = c.review || {};
  if (r.approved && r.approved.factsHash === c.factsHash) return "approved";
  if (r.approved && r.approved.factsHash !== c.factsHash) return "needs_rereview";
  return r.status || "none";
}

export const REVIEW_LABEL = {
  none: ["neutral", "Not reviewed"],
  requested: ["info", "Review requested"],
  clarification: ["warn", "Lawyer asked for clarification"],
  approved: ["ok", "Approved (this version)"],
  needs_rereview: ["warn", "Facts changed — new review needed"],
};

// Draft answers while filling in the questionnaire.
export function saveDraft(d) { localStorage.setItem(DRAFT, JSON.stringify(d)); }
export function loadDraft() { try { return JSON.parse(localStorage.getItem(DRAFT)) || null; } catch { return null; } }
export function clearDraft() { localStorage.removeItem(DRAFT); }

// File export / import.
export function download(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCase(c) { download(`${c.id}.crossing.json`, c); }

export function validateCaseFile(obj) {
  if (!obj || obj.schema !== SCHEMA || typeof obj.id !== "string" || !/^CX-[A-Z0-9]{4,12}$/.test(obj.id) || typeof obj.profile !== "object")
    throw new Error("This is not a Crossing case file.");
  return obj;
}

// Import: returns {case, merged}. If the case exists here, review data from the file is merged in.
export function importCase(obj) {
  validateCaseFile(obj);
  const existing = getCase(obj.id);
  if (!existing) return { case: saveCase(obj), merged: false };
  existing.review = obj.review || existing.review;
  if (obj.version > existing.version) {
    existing.profile = obj.profile; existing.version = obj.version;
    existing.factsHash = obj.factsHash; existing.versions = obj.versions;
  }
  return { case: saveCase(existing), merged: true };
}

export function readFileAsJSON(file) {
  return new Promise((res, rej) => {
    if (file.size > 2_000_000) return rej(new Error("File is too large."));
    const r = new FileReader();
    r.onload = () => { try { res(JSON.parse(r.result)); } catch { rej(new Error("The file is not valid JSON.")); } };
    r.onerror = () => rej(new Error("Could not read the file."));
    r.readAsText(file);
  });
}
