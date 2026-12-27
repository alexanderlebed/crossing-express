import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
// Collects every translatable string (id → English) from the code and the route data.
// Usage: node scripts/i18n-strings.mjs [out.json]   — also imported by tests/i18n.test.mjs.
import { fileURLToPath } from "node:url";
const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const out = process.argv[1] && process.argv[1].endsWith("i18n-strings.mjs") ? process.argv[2] : null;
const files = [join(root, "scripts/build.mjs"), ...readdirSync(join(root, "assets/js")).filter((f) => f.endsWith(".js")).map((f) => join(root, "assets/js", f)),
  ...readdirSync(join(root, "assets/js/data")).filter((f) => f.endsWith(".js")).map((f) => join(root, "assets/js/data", f))];
const strings = {}; const dup = [];
const re = /\bt\(\s*"([^"]+)"\s*,\s*"((?:[^"\\]|\\.)*)"/g;
let other = 0;
for (const f of files) {
  const s = readFileSync(f, "utf8");
  for (const m of s.matchAll(re)) {
    const en = JSON.parse('"' + m[2] + '"');
    if (strings[m[1]] && strings[m[1]] !== en) dup.push(m[1]);
    strings[m[1]] = en;
  }
  other += (s.match(/\bt\(\s*[`'(]/g) || []).length + (s.match(/\bt\(\s*"[^"]+"\s*,\s*[^"\s]/g) || []).length;
}
// Route data strings the engine/pages translate by id
const DNV = await import(join(root, "assets/js/data/route-es-dnv.js"));
const R = DNV.ROUTE;
strings["route.es-dnv.name"] = R.name;
strings["route.es-dnv.summary"] = R.summary;
R.whoFor.forEach((w, i) => (strings["route.whoFor." + i] = w));
for (const r of R.requirements) { strings[`req.${r.id}.title`] ??= r.title; strings[`req.${r.id}.detail`] = r.detail; }
for (const [k, p] of Object.entries(R.paths)) {
  strings[`path.${k}.title`] = p.title; strings[`path.${k}.validity`] = p.validity; strings[`path.${k}.decision`] = p.decision;
  p.notes.forEach((n, i) => (strings[`path.${k}.note.${i}`] = n));
}
for (const list of Object.values(R.documents)) for (const d of list) strings[`doc.${d.id}`] ??= d.title;
(R.limits || []).forEach((l, i) => (strings["limit." + i] ??= l));
for (const [k, r] of Object.entries(DNV.RULES)) if (r.note) strings["rule.note." + k] = r.note;
R.facts.forEach((x, i) => (strings["fact." + i] = x.text));
strings["req.switch.title"] ??= "Switching from your current permit";
strings["req.eu-family.title"] ??= "Family member of an EU or Spanish citizen";
export const STRINGS = strings;
if (out) { writeFileSync(out, JSON.stringify(strings, null, 1)); console.log("strings:", Object.keys(strings).length, "conflicting ids:", dup.length, dup.slice(0, 10), "non-literal t() calls:", other); }
