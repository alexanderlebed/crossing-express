// Spain — residence for international remote workers ("Digital Nomad").
// Every requirement below cites an official Spanish source (see SOURCES).
// Research notes with quotes: docs/research/spain-dnv-sources.md
// Do not edit a figure without re-checking the cited source and updating LAST_VERIFIED.

export const LAST_VERIFIED = "2026-12-27";

export const SOURCES = {
  law: {
    short: "Ley 14/2013 (BOE)",
    title: "Ley 14/2013, arts. 61–62, 74 bis–quinquies, 75–76 (consolidated text, BOE)",
    url: "https://www.boe.es/buscar/act.php?id=BOE-A-2013-10074",
    publisher: "Boletín Oficial del Estado",
  },
  faq: {
    short: "UGE-CE FAQ",
    title: "Teletrabajadores de carácter internacional — FAQ (UGE-CE, April 2026)",
    url: "https://www.inclusion.gob.es/documents/d/unidadgrandesempresas/nomadas-digitales-faqs-espanol",
    publisher: "Ministerio de Inclusión — Unidad de Grandes Empresas y Colectivos Estratégicos",
  },
  docsMain: {
    short: "UGE-CE documents",
    title: "Documentation for the main applicant, v2 (UGE-CE, July 2025)",
    url: "https://www.inclusion.gob.es/documents/d/unidadgrandesempresas/informacion-documentacion-pagina-web-titular-v2",
    publisher: "Ministerio de Inclusión — UGE-CE",
  },
  docsFamily: {
    short: "UGE-CE family documents",
    title: "Documentation for family members, v2 (UGE-CE)",
    url: "https://www.inclusion.gob.es/documents/d/unidadgrandesempresas/informacion-documentacion-pagina-web-familiares-v2",
    publisher: "Ministerio de Inclusión — UGE-CE",
  },
  uge: {
    short: "UGE-CE",
    title: "Teletrabajadores — UGE-CE landing page",
    url: "https://www.inclusion.gob.es/web/unidadgrandesempresas/teletrabajadores",
    publisher: "Ministerio de Inclusión — UGE-CE",
  },
  filing: {
    short: "Sede electrónica",
    title: "Online filing of residence applications (Sede electrónica)",
    url: "https://sede.inclusion.gob.es/-/presentacion-solicitudes-autorizacion-residencia?redirect=%2Fprocedimientos-y-servicios",
    publisher: "Sede electrónica del Ministerio de Inclusión",
  },
  fee: {
    short: "Fee 790-038",
    title: "Fee 790 code 038 — work and residence authorisations",
    url: "https://sede.inclusion.gob.es/w/autorizaciones-de-trabajo-y-residencia-tasa-038",
    publisher: "Sede electrónica del Ministerio de Inclusión",
  },
  smi: {
    short: "RD 126/2026 (BOE)",
    title: "Real Decreto 126/2026 — minimum wage (SMI) for 2026",
    url: "https://www.boe.es/boe/dias/2026/02/19/pdfs/BOE-A-2026-3815.pdf",
    publisher: "Boletín Oficial del Estado",
  },
  smi2027: {
    short: "RD 1013/2026 (BOE)",
    title: "Real Decreto 1013/2026 — minimum wage (SMI) for 2027, in force from 1 January 2027",
    url: "https://www.boe.es/boe/dias/2026/11/19/pdfs/BOE-A-2026-24189.pdf",
    publisher: "Boletín Oficial del Estado",
  },
  consulateTable: {
    short: "Embassy in Hanoi — SMI table",
    title: "Income thresholds for the telework visa based on SMI 2026 (Embassy of Spain in Hanoi)",
    url: "https://www.exteriores.gob.es/DocumentosAuxiliaresSC/Vietnam/HANOI%20%28E%29/SMI.pdf",
    publisher: "Ministerio de Asuntos Exteriores",
  },
  procedure: {
    short: "Ley 39/2015 (BOE)",
    title: "Ley 39/2015, art. 30.2 — deadlines in days are working days unless stated otherwise",
    url: "https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565",
    publisher: "Boletín Oficial del Estado",
  },
  consulate: {
    short: "Consulate page",
    title: "Telework visa — example consular page (Consulate General of Spain in Houston)",
    url: "https://www.exteriores.gob.es/Consulados/houston/en/ServiciosConsulares/Paginas/Consular/TELEWORK-Visa-(Digital-Nomad-Visa)-.aspx",
    publisher: "Ministerio de Asuntos Exteriores",
  },
  tax: {
    short: "Agencia Tributaria",
    title: "Special regime for workers moving to Spain (art. 93 LIRPF) — AEAT summary",
    url: "https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c02-irpf-cuestiones-generales/sujecion-irpf-aspectos-personales/regimen-fiscal-especial-aplicable-trabajadores-desplazados/cuadro-resumen.html",
    publisher: "Agencia Tributaria",
  },
  euFreeMovement: {
    short: "Your Europe",
    title: "Residence rights of EU citizens in another EU country (Your Europe)",
    url: "https://europa.eu/youreurope/citizens/residence/residence-rights/index_en.htm",
    publisher: "European Union",
  },
};

// Spanish minimum wage (SMI) by year. Thresholds use the MONTHLY SMI set by the decree
// (14-payment base): UGE-CE says "200% del SMI vigente" monthly; consulates publish
// 2,442 € for 2026 (Embassy in Hanoi table, Consulate in Houston). No official source uses
// annual ÷ 12, which is shown only as a safety margin. See docs/research/spain-dnv-reverify-2026-12-27.md
export const SMI_TABLE = [
  { year: 2026, from: "2026-01-01", monthly: 1221, annual: 17094, source: "smi" },
  { year: 2027, from: "2027-01-01", monthly: 1286, annual: 18004, source: "smi2027" },
];

const isoDay = (d) => (d instanceof Date ? d : new Date(d || Date.now())).toISOString().slice(0, 10);

export function smiFor(date) {
  const day = isoDay(date);
  let cur = SMI_TABLE[0];
  for (const r of SMI_TABLE) if (r.from <= day) cur = r;
  return cur;
}

// The next SMI if it is already published and takes effect within `days` days.
export function upcomingSmi(date, days = 90) {
  const day = isoDay(date);
  const limit = isoDay(new Date(new Date(day).getTime() + days * 864e5));
  return SMI_TABLE.find((r) => r.from > day && r.from <= limit) || null;
}

// Back-compat constants (current year at load time).
export const SMI_MONTHLY_14 = smiFor().monthly;
export const SMI_ANNUAL = smiFor().annual;
export const SMI_MONTHLY_12 = SMI_ANNUAL / 12;

// Income thresholds as % of SMI (UGE FAQ Q19; documentation list).
export const INCOME_SHARE = { applicant: 2.0, firstFamilyMember: 0.75, eachAdditional: 0.25 };

export const VALIDITY = {
  visaMonths: 12, // art. 74 quater.1 — up to one year
  permitMonths: 36, // art. 74 quinquies.2 — up to three years
  renewalMonths: 24, // art. 74 quinquies.3
};

// Savings may top up (not replace) income from work for the whole validity requested
// ("toda la vigencia de la autorización" — UGE-CE documentation list).
export const SAVINGS_MONTHS = { consulate: VALIDITY.visaMonths, inSpain: VALIDITY.permitMonths };

export const FEES = {
  ugeInitialEUR: 73.26, // UGE FAQ Q20 — per applicant, also each family member
};

export const ROUTE = {
  id: "es-dnv",
  country: "ES",
  slug: "spain-digital-nomad",
  name: "Spain — Residence for international remote workers",
  shortName: "Spain Digital Nomad",
  legalBasis: "Ley 14/2013, arts. 74 bis – 74 quinquies (introduced by Ley 28/2022)",
  summary:
    "For non-EU nationals who work remotely for companies located outside Spain. You can apply from abroad for a visa of up to 1 year, or from inside Spain (while staying legally) for a residence permit of up to 3 years, renewable for 2-year periods.",
  whoFor: [
    "Nationals of countries outside the EU, EEA and Switzerland, aged 18 or over.",
    "Employees working remotely only for companies located outside Spain.",
    "Freelancers working remotely for foreign clients; up to 20% of their work may be for Spanish companies.",
  ],
  requirements: [
    {
      id: "nationality",
      title: "Non-EU/EEA/Swiss national, 18 or older",
      detail:
        "EU, EEA and Swiss citizens cannot use this permit — they already have the right to live and work in Spain under EU free movement rules.",
      sources: ["law", "faq"],
    },
    {
      id: "remote",
      title: "Work done exclusively remotely",
      detail: "The activity must be carried out only through computer, telematic and telecommunication systems.",
      sources: ["law", "faq"],
    },
    {
      id: "foreign-employer",
      title: "Work for companies located outside Spain",
      detail:
        "Employees may work only for companies outside Spain. Freelancers may work for Spanish companies, but no more than 20% of their total professional activity, and never as employees.",
      sources: ["law", "faq"],
    },
    {
      id: "relationship",
      title: "At least 3 months of working relationship",
      detail:
        "You must have worked for the employer (or, as a freelancer, for one or more foreign companies) for at least the last 3 months before applying. If you are the sole owner of the company or have effective control of it, the length of the relationship is assumed — the company must still have more than 1 year of activity.",
      sources: ["law", "docsMain"],
    },
    {
      id: "company-age",
      title: "The company has operated for at least 1 year",
      detail: "The employer or client company (or its group) must show real, continuous activity for at least one year.",
      sources: ["law"],
    },
    {
      id: "remote-permission",
      title: "The employer allows remote work from Spain",
      detail:
        "A letter from the foreign company authorising you to work from Spain and stating your salary in euros.",
      sources: ["law", "docsMain"],
    },
    {
      id: "qualification",
      title: "Degree or 3 years of professional experience",
      detail:
        "A university or postgraduate degree, vocational training, or business school qualification — or at least 3 years of professional experience in similar functions. For regulated professions, the UGE-CE accepts homologation of the degree or a notarised declaration that you will not practise that profession in Spain; consulates may require homologation.",
      sources: ["law", "docsMain"],
    },
    {
      id: "income",
      title: "Minimum gross monthly income from work",
      detail:
        "200% of the monthly Spanish minimum wage (SMI) for the applicant, plus 75% for the first family member and 25% for each additional one, all on the same monthly base. Amounts are gross and must come from work. Savings can top up — not replace — income from work, and must cover the shortfall for the whole validity requested (up to 36 months for a permit from Spain).",
      sources: ["faq", "docsMain", "smi", "smi2027", "consulateTable", "consulate"],
    },
    {
      id: "criminal",
      title: "No criminal record",
      detail:
        "By law and for the UGE-CE: criminal record certificates from every country where you lived in the last 2 years, plus a sworn declaration covering the last 5 years. Only offences that are crimes under Spanish law count. Some consulates (for example Houston and New York) ask for certificates covering 5 years. Minors coming as family members do not need one.",
      sources: ["law", "faq", "consulate"],
    },
    {
      id: "legal-stay",
      title: "Not staying irregularly in Spain",
      detail:
        "You cannot be in Spain irregularly. Applications from inside Spain require a regular stay (for example a visa-free or visa stay that has not expired). Holders of a non-lucrative residence permit cannot switch; students with a stay that allows work can switch only if they have been registered in Spanish Social Security since the remote work began.",
      sources: ["law"],
    },
    {
      id: "insurance",
      title: "Health insurance",
      detail:
        "Public insurance, or private health insurance with an insurer authorised in Spain. Travel insurance and policies with waiting periods or co-payments are not accepted. Not needed if you will be registered in Spanish Social Security.",
      sources: ["law", "faq", "docsMain"],
    },
    {
      id: "social-security",
      title: "Social Security coverage",
      detail:
        "Registration is mandatory. Employees: the foreign company registers in Spanish Social Security, unless a bilateral or international agreement applies and your home institution issues a certificate covering telework from Spain. Freelancers must register in the Spanish self-employed scheme (RETA).",
      sources: ["faq", "docsMain"],
    },
  ],
  paths: {
    consulate: {
      title: "Apply from abroad: telework visa at a Spanish consulate",
      validity: "Up to 1 year",
      decision: "10 working days by law; may be extended if an interview or more documents are requested",
      notes: [
        "Apply at the Spanish consulate responsible for your place of residence. Document lists and fees vary by consulate — check your consulate's own page.",
        "The visa allows you to live and work remotely in Spain. Within 60 calendar days before it expires, you can apply for the 3-year residence permit from Spain.",
      ],
      sources: ["law", "consulate", "faq"],
    },
    inSpain: {
      title: "Apply from Spain: residence permit with the UGE-CE",
      validity: "Up to 3 years, renewable for 2-year periods",
      decision:
        "20 working days by law; if there is no decision in time, the permit is granted by administrative silence (you can request a certificate of this)",
      notes: [
        "Only possible while you are in Spain legally. Filing extends your current legal stay until a decision is made.",
        "Filing is online, with a digital certificate, on the Ministry's electronic office (form MI-T; MI-F for family members) — by you or by a representative with their own digital certificate.",
        "Renewal: apply within 60 days before expiry; an application filed up to 90 days after expiry is still accepted, but a fine may apply.",
        "After approval you must register with Social Security; if you do not, the permit can be terminated. Permits longer than 6 months require a foreigner identity card (TIE).",
      ],
      sources: ["law", "filing", "faq", "procedure"],
    },
  },
  documents: {
    common: [
      { id: "form", title: "Application form (MI-T for UGE filing; consulates use the national visa form)", sources: ["docsMain"] },
      { id: "passport", title: "Copy of your full passport (all pages)", sources: ["docsMain"] },
      { id: "fee", title: "Fee form 790 code 038 and proof of payment (UGE: 73.26 € per applicant)", sources: ["faq", "fee"] },
      { id: "cv", title: "CV (simple translation is enough)", sources: ["docsMain"] },
      { id: "qualification", title: "Degree certificate, or proof of 3 years' experience (employment record and employer certificates)", sources: ["docsMain"] },
      { id: "criminal", title: "Criminal record certificates (last 2 years, every country of residence) and a sworn declaration for 5 years — legalised or apostilled, with sworn translation", sources: ["law", "docsMain"] },
      { id: "insurance", title: "Health insurance certificate (insurer authorised in Spain, no co-payments or waiting periods) — unless you join Spanish Social Security", sources: ["faq", "docsMain"] },
      { id: "income", title: "Proof of income: payslips or invoices for the last 3 months, plus a bank certificate showing the matching payments", sources: ["docsMain"] },
      { id: "company-registry", title: "Company registry certificate showing at least 1 year of activity", sources: ["law", "docsMain"] },
    ],
    employee: [
      { id: "contract", title: "Employment contract showing at least 3 months with the employer", sources: ["docsMain"] },
      { id: "employer-letter", title: "Letter from the employer authorising remote work from Spain and stating your salary in euros", sources: ["docsMain"] },
      { id: "ss-employee", title: "Social Security: home-country certificate of coverage under an applicable agreement, or the employer's registration in Spanish Social Security", sources: ["faq", "docsMain"] },
    ],
    freelancer: [
      { id: "client-contracts", title: "Commercial contracts with foreign clients covering at least the last 3 months, and the terms for working remotely", sources: ["law", "docsMain"] },
      { id: "spanish-share", title: "Evidence that work for Spanish companies (if any) is at most 20% of your activity", sources: ["law", "faq"] },
      { id: "ss-freelancer", title: "Plan to register in the Spanish self-employed scheme (RETA) — mandatory for freelancers", sources: ["faq"] },
    ],
    owner: [
      { id: "ownership", title: "Proof that you are the sole owner or have effective control of the company (relationship length is then assumed)", sources: ["docsMain"] },
      { id: "corp-tax", title: "The company's latest corporate tax return and its social security employee history", sources: ["docsMain"] },
    ],
    family: [
      { id: "family-link", title: "Marriage or partnership certificate, children's birth certificates — legalised or apostilled, with sworn translation", sources: ["docsFamily"] },
      { id: "family-forms", title: "Form MI-F and fee 790-038 for each family member", sources: ["docsFamily", "faq"] },
      { id: "family-dependency", title: "For adult children or parents: proof of economic dependency", sources: ["docsFamily", "law"] },
    ],
  },
  facts: [
    { text: "Family members (spouse or partner, children, dependent parents) can apply together with you or later, and may work without restriction.", sources: ["law", "faq"] },
    { text: "Holders of a non-lucrative residence permit cannot switch to this permit, because that permit does not allow work.", sources: ["faq"] },
    { text: "Remote employees with this visa may opt for Spain's special tax regime for incoming workers (art. 93 LIRPF): 24% on general income up to 600,000 €, if they were not Spanish tax residents in the previous 5 years. The option must be filed within 6 months of registering with Spanish Social Security. Freelancers qualify only as entrepreneurs (art. 70 Ley 14/2013) or highly qualified start-up / R&D professionals.", sources: ["tax"] },
    { text: "EU, EEA and Swiss citizens — and anyone to whom EU free-movement law applies, including non-EU family members of EU citizens — use the EU regime instead of this permit.", sources: ["law", "faq"] },
    { text: "If your employer has a branch or entity in Spain, the right route is usually an intra-company transfer, not this permit.", sources: ["faq"] },
    { text: "Consulates add their own requirements: several ask for a NIE before you apply, a passport valid for at least 1 year, or proof of Social Security registration before issuing the visa. Check your consulate's page.", sources: ["consulate"] },
  ],
  limits: [
    "Consulates publish the threshold on the monthly SMI (2,442 € in 2026); the UGE-CE publishes no euro figure, so its examiners' exact practice is not confirmed.",
    "Which year's SMI applies to an application filed in one year and decided in the next is not stated.",
    "How much of the amount savings may cover, and how consulates treat savings, is not stated.",
    "Freelancers from countries with a bilateral Social Security agreement: the UGE-CE says they must join RETA, some consulates say they may keep their home system.",
    "Whether job-seekers and other statuses not named in the FAQ can switch from Spain, and whether family members of Spanish nationals can use this route, is not stated.",
    "Consular visa fees differ by nationality; the renewal fee and the TIE card fee for this permit were not confirmed.",
    "We found no official statement on whether years on this permit count towards long-term residence or citizenship.",
    "Real processing times vary and are not published.",
  ],
  sourceKeys: ["law", "faq", "docsMain", "docsFamily", "uge", "filing", "fee", "smi", "smi2027", "consulateTable", "consulate", "procedure", "tax"],
};

export function shareFor(familyMembers) {
  const n = Math.max(0, familyMembers | 0);
  return (
    INCOME_SHARE.applicant +
    (n >= 1 ? INCOME_SHARE.firstFamilyMember : 0) +
    (n > 1 ? (n - 1) * INCOME_SHARE.eachAdditional : 0)
  );
}

// monthly: the official threshold (monthly SMI × share).
// monthly12: annual SMI ÷ 12 × share — a safety margin only, not a legal threshold.
// next: the same for the next SMI if already published and in force within 90 days.
export function incomeThresholds(familyMembers, date) {
  const share = shareFor(familyMembers);
  const smi = smiFor(date);
  const up = upcomingSmi(date);
  const calc = (r) => ({ year: r.year, from: r.from, monthly: Math.round(share * r.monthly), monthly12: Math.round((share * r.annual) / 12), source: r.source });
  const cur = calc(smi);
  return {
    share,
    year: cur.year,
    monthly: cur.monthly,
    monthly14: cur.monthly, // legacy name
    monthly12: cur.monthly12,
    source: cur.source,
    next: up ? calc(up) : null,
  };
}
