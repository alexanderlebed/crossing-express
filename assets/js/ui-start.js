import { ISO_CODES, LANGUAGES } from "./data/countries.js";
import { regionName } from "./common.js";
import { upsertFromProfile, saveDraft, loadDraft, clearDraft, getCase } from "./store.js";

const form = document.getElementById("intake");
const steps = [...form.querySelectorAll(".form-step")];
const bars = [...document.querySelectorAll(".progress span")];
const label = document.getElementById("step-label");
const back = document.getElementById("back");
const next = document.getElementById("next");
const finish = document.getElementById("finish");
const params = new URLSearchParams(location.search);
const editId = params.get("id");
let step = 0;

/* Populate pickers */
const sorted = ISO_CODES.map((c) => [c, regionName(c)]).sort((a, b) => a[1].localeCompare(b[1]));
for (const id of ["cit1", "cit2", "residence"]) {
  const sel = document.getElementById(id);
  sel.add(new Option(id === "cit2" ? "None" : "Choose a country…", ""));
  for (const [c, n] of sorted) sel.add(new Option(n, c));
}
const LANG_PICK = ["en", "es", "pt", "fr", "de", "it", "nl", "ru", "uk", "ar", "tr", "zh", "ja", "hi", "pl", "el"];
document.getElementById("languages").innerHTML = LANG_PICK.map(
  (l) => `<label class="choice"><input type="checkbox" name="lang" value="${l}"> ${LANGUAGES[l]}</label>`
).join("");

/* Read / write form */
function val(name) {
  const els = form.elements[name];
  if (!els) return undefined;
  if (els instanceof RadioNodeList) return els.value || undefined;
  if (els.type === "checkbox") return els.checked;
  return els.value;
}
const num = (v) => (v === "" || v == null ? null : Number(v));

function readProfile() {
  const work = val("work");
  const remote = ["remote_employee", "remote_freelancer", "business_owner"].includes(work);
  return {
    citizenships: [val("cit1"), val("cit2")].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i),
    age: num(val("age")),
    residence: val("residence") || null,
    residenceStatus: val("residenceStatus") || null,
    permitType: val("residenceStatus") === "temporary" ? val("permitType") || null : null,
    work: work || null,
    employerLocation: ["remote_employee", "business_owner"].includes(work) ? val("employerLocation") || null : null,
    owns100: work === "business_owner" ? val("owns100") || null : null,
    spanishShare: work === "remote_freelancer" ? num(val("spanishShare")) : null,
    relationshipMonths: remote ? num(val("relationshipMonths")) : null,
    companyAge: remote ? val("companyAge") || null : null,
    income: num(val("income")),
    savings: num(val("savings")),
    qualification: val("qualification") || null,
    regulatedProfession: val("regulatedProfession") || null,
    criminal: val("criminal") || null,
    spainTaxResident5y: val("spainTaxResident5y") || null,
    partner: val("partner") === "yes",
    familyEU: val("partner") === "yes" ? val("familyEU") || null : null,
    children: num(val("children")) || 0,
    parents: num(val("parents")) || 0,
    languages: [...form.querySelectorAll('input[name="lang"]:checked')].map((i) => i.value),
    climate: val("climate") || "any",
    priorities: { safety: val("pr_safety"), cost: val("pr_cost"), eu: val("pr_eu"), english: val("pr_english") },
    timeline: val("timeline") || null,
  };
}

function setRadio(name, v) {
  if (v == null) return;
  const el = form.querySelector(`input[name="${name}"][value="${CSS.escape(String(v))}"]`);
  if (el) el.checked = true;
}
function fill(p) {
  if (!p) return;
  const [c1, c2] = p.citizenships || [];
  form.elements.cit1.value = c1 || "";
  form.elements.cit2.value = c2 || "";
  for (const k of ["age", "spanishShare", "relationshipMonths", "income", "savings", "children", "parents"])
    if (p[k] != null) form.elements[k].value = p[k];
  if (p.residence) form.elements.residence.value = p.residence;
  if (p.permitType) form.elements.permitType.value = p.permitType;
  for (const k of ["residenceStatus", "work", "employerLocation", "owns100", "companyAge", "qualification", "regulatedProfession", "criminal", "spainTaxResident5y", "climate", "timeline", "familyEU"])
    setRadio(k, p[k]);
  setRadio("partner", p.partner ? "yes" : "no");
  for (const l of p.languages || []) { const el = form.querySelector(`input[name="lang"][value="${l}"]`); if (el) el.checked = true; }
  const pr = p.priorities || {};
  form.elements.pr_safety.checked = !!pr.safety; form.elements.pr_cost.checked = !!pr.cost;
  form.elements.pr_eu.checked = !!pr.eu; form.elements.pr_english.checked = !!pr.english;
}

/* Conditional fields */
function sync() {
  const work = val("work");
  form.querySelectorAll("[data-show]").forEach((el) => el.classList.toggle("hidden", !el.dataset.show.split(" ").includes(work)));
  document.getElementById("permit-type-field").classList.toggle("hidden", val("residenceStatus") !== "temporary");
  document.getElementById("family-eu-field").classList.toggle("hidden", val("partner") !== "yes");
}

/* Steps */
function show(i) {
  step = Math.max(0, Math.min(steps.length - 1, i));
  steps.forEach((s, j) => s.classList.toggle("active", j === step));
  bars.forEach((b, j) => b.classList.toggle("on", j <= step));
  label.textContent = `Step ${step + 1} of ${steps.length}: ${steps[step].dataset.title}`;
  back.disabled = step === 0;
  next.classList.toggle("hidden", step === steps.length - 1);
  finish.classList.toggle("hidden", step !== steps.length - 1);
}

function validate() {
  if (step !== 0) return true;
  let ok = true;
  for (const n of ["cit1", "residence"]) {
    const bad = !val(n);
    form.querySelector(`[data-err="${n}"]`).classList.toggle("hidden", !bad);
    if (bad) { ok && form.elements[n].focus(); ok = false; }
  }
  return ok;
}

next.addEventListener("click", () => {
  if (!validate()) return;
  show(step + 1);
  steps[step].querySelector("h2").scrollIntoView({ block: "start", behavior: "smooth" });
});
back.addEventListener("click", () => show(step - 1));
form.addEventListener("input", () => { sync(); if (!editId) saveDraft(readProfile()); });
form.addEventListener("change", () => { sync(); if (!editId) saveDraft(readProfile()); });

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (step < steps.length - 1) { next.click(); return; } // Enter key on an earlier step
  if (!val("cit1") || !val("residence")) { show(0); validate(); return; }
  const c = upsertFromProfile(readProfile(), editId || undefined);
  clearDraft();
  location.href = "/case?id=" + encodeURIComponent(c.id);
});

/* Init */
if (editId) {
  const c = getCase(editId);
  if (c) { fill(c.profile); document.querySelector("h1").textContent = "Edit your answers"; finish.textContent = "Update my case"; }
} else {
  fill(loadDraft());
}
sync();
show(0);
