// Human-readable labels for case facts and requirements, shared by the case page,
// the PDF and the reviewer workspace.
import { t, country, eur } from "./i18n.js";
import * as DNV from "./data/route-es-dnv.js";
import { ALL_MATERIAL_FIELDS } from "./engine.js";

export const FACT_FIELDS = ALL_MATERIAL_FIELDS;

export function factLabel(k) {
  const L = {
    age: t("f.age", "Age"), citizenships: t("f.citizenships", "Citizenship"), residence: t("f.residence", "Lives in"),
    residenceStatus: t("f.residenceStatus", "Status there"), permitType: t("f.permitType", "Permit type"), work: t("f.work", "Work"),
    employerLocation: t("f.employerLocation", "Employer location"), spanishShare: t("f.spanishShare", "Work for Spanish companies (%)"),
    relationshipMonths: t("f.relationshipMonths", "Months with employer or clients"), owns100: t("f.owns100", "Sole owner or controls company"),
    companyAge: t("f.companyAge", "Company active ≥ 1 year"), qualification: t("f.qualification", "Qualification"),
    regulatedProfession: t("f.regulatedProfession", "Regulated profession"), income: t("f.income", "Gross monthly income from work"),
    savings: t("f.savings", "Savings"), partner: t("f.partner", "Spouse or partner"), children: t("f.children", "Children under 18"),
    adultChildren: t("f.adultChildren", "Dependent adult children"), parents: t("f.parents", "Dependent parents"),
    criminal: t("f.criminal", "Criminal record"), spainTaxResident5y: t("f.spainTaxResident5y", "Spanish tax resident (last 5 years)"),
    familyEU: t("f.familyEU", "Partner is EU or Spanish citizen"), remoteOnly: t("f.remoteOnly", "All work can be done remotely"),
    remoteAllowed: t("f.remoteAllowed", "Employer or clients allow work from Spain"), insurance: t("f.insurance", "Health insurance"),
    socialSecurity: t("f.socialSecurity", "Social Security"), filingDate: t("f.filingDate", "Planned application month"),
  };
  return L[k] || k;
}

function valueLabel(v) {
  const V = {
    citizen: t("v.citizen", "Citizen"), permanent: t("v.permanent", "Permanent resident"), temporary: t("v.temporary", "Temporary permit"),
    visitor: t("v.visitor", "Visitor"), irregular: t("v.irregular", "No valid status"), work: t("v.work", "Work permit"),
    study: t("v.study", "Student"), non_lucrative: t("v.non_lucrative", "Non-lucrative"), other: t("v.other", "Other"),
    remote_employee: t("v.remote_employee", "Remote employee"), remote_freelancer: t("v.remote_freelancer", "Remote freelancer"),
    business_owner: t("v.business_owner", "Company owner (remote)"), local_employee: t("v.local_employee", "Local employee"),
    retired: t("v.retired", "Retired / passive income"), student: t("v.student", "Student"), not_working: t("v.not_working", "Not working"),
    abroad: t("v.abroad", "Outside Spain"), spain: t("v.spain", "In Spain"), unknown: t("v.unknown", "Not sure"), unsure: t("v.unsure", "Not sure"),
    yes: t("v.yes", "Yes"), no: t("v.no", "No"), none: t("v.none", "None"), degree: t("v.degree", "Degree"),
    experience: t("v.experience", "3+ years' experience"), neither: t("v.neither", "Neither"), eu: t("v.eu", "Yes — EU/EEA/Swiss"),
    es: t("v.es", "Yes — Spanish"), ss: t("v.ss", "Spanish Social Security"), private: t("v.private", "Private, insurer authorised in Spain"),
    employer: t("v.employer", "Employer registers in Spain"), certificate: t("v.certificate", "Certificate under an agreement"),
    reta: t("v.reta", "Will register in RETA"),
  };
  return V[v] || v;
}

export function factValue(k, v) {
  if (v == null || v === "") return "—";
  if (k === "citizenships") return (v || []).map(country).join(", ") || "—";
  if (k === "residence") return country(v);
  if (k === "income" || k === "savings") return eur(v);
  if (k === "partner") return v ? t("v.yes", "Yes") : t("v.no", "No");
  if (k === "none") return t("v.none", "None");
  if (k === "criminal" && v === "none") return t("v.criminalNone", "None declared");
  if (typeof v === "string") return valueLabel(v);
  return String(v);
}

const EXTRA = {
  switch: "Switching from your current permit",
  "eu-family": "Family member of an EU or Spanish citizen",
};
export function reqTitle(id) {
  const r = DNV.ROUTE.requirements.find((x) => x.id === id);
  return t(`req.${id}.title`, r ? r.title : EXTRA[id] || id);
}
export function reqSources(id) {
  const r = DNV.ROUTE.requirements.find((x) => x.id === id);
  if (r) return r.sources;
  return { switch: ["faq"], "eu-family": ["law", "faq"] }[id] || [];
}

export const statusLabel = (s) => ({
  met: t("st.met", "met"), not_met: t("st.not_met", "not met"), unknown: t("st.unknown", "needs information or a lawyer"), na: t("st.na", "not applicable"),
}[s] || s);
export const ICON = { met: "✓", not_met: "✕", unknown: "?", na: "–" };
