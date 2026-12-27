import "./boot.js";
import { ISO_CODES } from "./data/countries.js";
import { t, country, href } from "./i18n.js";
import { checkInt, normalizeProfile } from "./engine.js";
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
const sorted = ISO_CODES.map((c) => [c, country(c)]).sort((a, b) => a[1].localeCompare(b[1]));
for (const id of ["cit1", "cit2", "residence"]) {
  const sel = document.getElementById(id);
  sel.add(new Option(id === "cit2" ? t("start.none", "None") : t("start.choose", "Choose a country…"), ""));
  for (const [c, n] of sorted) sel.add(new Option(n, c));
}

/* Read / write form */
function val(name) {
  const els = form.elements[name];
  if (!els) return undefined;
  if (els instanceof RadioNodeList) return els.value || undefined;
  if (els.type === "checkbox") return els.checked;
  return els.value;
}
const INT_FIELDS = ["age", "spanishShare", "relationshipMonths", "income", "savings", "children", "adultChildren", "parents"];
const visible = (name) => {
  const el = form.elements[name];
  if (!el) return false;
  if (el instanceof RadioNodeList) return [...el].some((x) => !x.closest(".hidden"));
  return !el.closest(".hidden");
};

function readProfile() {
  const work = val("work");
  const remote = ["remote_employee", "remote_freelancer", "business_owner"].includes(work);
  const num = (k) => checkInt(k, val(k)).value;
  return normalizeProfile({
    citizenships: [val("cit1"), val("cit2")].filter(Boolean),
    age: num("age"),
    residence: val("residence") || null,
    residenceStatus: val("residenceStatus") || null,
    permitType: val("residenceStatus") === "temporary" ? val("permitType") || null : null,
    work: work || null,
    employerLocation: ["remote_employee", "business_owner"].includes(work) ? val("employerLocation") || null : null,
    owns100: work === "business_owner" ? val("owns100") || null : null,
    spanishShare: work === "remote_freelancer" ? num("spanishShare") : null,
    relationshipMonths: remote ? num("relationshipMonths") : null,
    companyAge: remote ? val("companyAge") || null : null,
    remoteOnly: remote ? val("remoteOnly") || null : null,
    remoteAllowed: remote ? val("remoteAllowed") || null : null,
    income: num("income"),
    savings: num("savings"),
    qualification: val("qualification") || null,
    regulatedProfession: val("regulatedProfession") || null,
    criminal: val("criminal") || null,
    spainTaxResident5y: val("spainTaxResident5y") || null,
    partner: val("partner") === "yes",
    familyEU: val("partner") === "yes" ? val("familyEU") || null : null,
    children: num("children") || 0,
    adultChildren: num("adultChildren") || 0,
    parents: num("parents") || 0,
    insurance: val("insurance") || null,
    socialSecurity: val("socialSecurity") || null,
    filingDate: val("filingDate") || null,
  });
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
  for (const k of INT_FIELDS) if (p[k] != null) form.elements[k].value = p[k];
  if (p.residence) form.elements.residence.value = p.residence;
  if (p.permitType) form.elements.permitType.value = p.permitType;
  if (p.filingDate) form.elements.filingDate.value = p.filingDate;
  for (const k of ["residenceStatus", "work", "employerLocation", "owns100", "companyAge", "remoteOnly", "remoteAllowed", "qualification", "regulatedProfession", "criminal", "spainTaxResident5y", "familyEU", "insurance", "socialSecurity"])
    setRadio(k, p[k]);
  setRadio("partner", p.partner ? "yes" : "no");
}

/* Conditional fields */
function sync() {
  const work = val("work");
  form.querySelectorAll("[data-show]").forEach((el) => el.classList.toggle("hidden", !el.dataset.show.split(" ").includes(work)));
  form.querySelectorAll("[data-show-label]").forEach((el) => el.classList.toggle("hidden", !el.dataset.showLabel.split(" ").includes(work)));
  document.getElementById("permit-type-field").classList.toggle("hidden", val("residenceStatus") !== "temporary");
  document.getElementById("family-eu-field").classList.toggle("hidden", val("partner") !== "yes");
  // A Social Security answer that no longer fits the type of work is cleared.
  const ss = form.querySelector('input[name="socialSecurity"]:checked');
  if (ss && ss.closest(".hidden")) ss.checked = false;
}

/* Validation: every number is a whole number in range; required answers on step 1 */
function showErr(name, msg) {
  const el = form.querySelector(`[data-err="${name}"]`);
  if (!el) return;
  if (msg) el.textContent = msg;
  el.classList.toggle("hidden", !msg);
  const input = form.elements[name];
  if (input && input.setAttribute) input.setAttribute("aria-invalid", msg ? "true" : "false");
}
function validateStep(i) {
  let first = null;
  const names = new Set([...steps[i].querySelectorAll("input, select")].map((el) => el.name).filter(Boolean));
  for (const k of INT_FIELDS) {
    if (!names.has(k)) continue;
    if (!visible(k)) { showErr(k, ""); continue; }
    const { error } = checkInt(k, val(k));
    showErr(k, error || "");
    if (error && !first) first = k;
  }
  if (i === 0) {
    for (const n of ["cit1", "residence"]) {
      const bad = !val(n);
      showErr(n, bad ? (n === "cit1" ? t("start.errCit", "Please choose your citizenship.") : t("start.errRes", "Please choose where you live now.")) : "");
      if (bad && !first) first = n;
    }
  }
  if (names.has("filingDate")) {
    const v = val("filingDate");
    const bad = v && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
    showErr("filingDate", bad ? t("start.errMonth", "Choose a month and year.") : "");
    if (bad && !first) first = "filingDate";
  }
  if (first) { const el = form.elements[first]; (el instanceof RadioNodeList ? el[0] : el).focus(); }
  return !first;
}

/* Steps */
function show(i) {
  step = Math.max(0, Math.min(steps.length - 1, i));
  steps.forEach((s, j) => s.classList.toggle("active", j === step));
  bars.forEach((b, j) => b.classList.toggle("on", j <= step));
  label.textContent = t("start.stepLabel", "Step {n} of {total}: {title}", { n: step + 1, total: steps.length, title: steps[step].dataset.title });
  back.disabled = step === 0;
  next.classList.toggle("hidden", step === steps.length - 1);
  finish.classList.toggle("hidden", step !== steps.length - 1);
}

next.addEventListener("click", () => {
  if (!validateStep(step)) return;
  show(step + 1);
  label.scrollIntoView({ block: "start", behavior: "smooth" });
});
back.addEventListener("click", () => show(step - 1));
const onChange = () => { sync(); if (!editId) saveDraft(readProfile()); };
form.addEventListener("input", onChange);
form.addEventListener("change", onChange);

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (step < steps.length - 1) { next.click(); return; } // Enter key on an earlier step
  for (let i = 0; i < steps.length; i++) if (!validateStep(i)) { show(i); return; }
  const c = upsertFromProfile(readProfile(), editId || undefined);
  clearDraft();
  location.href = href("/case") + "?id=" + encodeURIComponent(c.id);
});

/* Init */
if (editId) {
  const c = getCase(editId);
  if (c) { fill(c.profile); document.querySelector("h1").textContent = t("start.editH", "Edit your answers"); finish.textContent = t("start.update", "Update my case"); }
} else {
  fill(loadDraft());
}
sync();
show(0);
