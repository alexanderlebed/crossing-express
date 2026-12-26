// Spain — residence for international remote workers ("Digital Nomad").
// Every requirement below cites an official Spanish source (see SOURCES).
// Research notes with quotes: docs/research/spain-dnv-sources.md
// Do not edit a figure without re-checking the cited source and updating LAST_VERIFIED.

export const LAST_VERIFIED = "2026-12-26";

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

// Minimum wage 2026 (RD 126/2026): 1,221 €/month in 14 payments (17,094 €/year).
export const SMI_MONTHLY_14 = 1221;
export const SMI_ANNUAL = 17094;
export const SMI_MONTHLY_12 = SMI_ANNUAL / 12; // 1,424.50 € — used if income is assessed on 12 payments

// Income thresholds as % of SMI (UGE FAQ Q19; documentation list).
export const INCOME_SHARE = { applicant: 2.0, firstFamilyMember: 0.75, eachAdditional: 0.25 };

export const VALIDITY = {
  visaMonths: 12, // art. 74 quater.1 — up to one year
  permitMonths: 36, // art. 74 quinquies.2 — up to three years
  renewalMonths: 24, // art. 74 quinquies.3
};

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
        "You must have worked for the employer (or, as a freelancer, for one or more foreign companies) for at least the last 3 months before applying. If you own 100% of the company, the length of the relationship is assumed.",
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
        "A university or postgraduate degree, vocational training, or business school qualification — or at least 3 years of professional experience. For regulated professions, homologation of the degree or a notarised declaration that you will not practise that profession in Spain.",
      sources: ["law", "docsMain"],
    },
    {
      id: "income",
      title: "Minimum gross monthly income from work",
      detail:
        "200% of the Spanish minimum wage (SMI) for the applicant, plus 75% for the first family member and 25% for each additional one. Amounts are gross. Savings or liquid assets may cover a shortfall for the whole validity of the permit.",
      sources: ["faq", "docsMain", "smi", "consulate"],
    },
    {
      id: "criminal",
      title: "No criminal record",
      detail:
        "Criminal record certificates from Spain and every country where you lived in the last 2 years, plus a sworn declaration covering the last 5 years. Some consulates ask for more (for example certificates covering 5 years).",
      sources: ["law", "faq", "consulate"],
    },
    {
      id: "legal-stay",
      title: "Not staying irregularly in Spain",
      detail:
        "You cannot be in Spain irregularly. Applications from inside Spain require a regular stay (for example a visa-free or visa stay that has not expired).",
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
        "20 days by law; if there is no decision in time, the permit is granted by administrative silence (you can request a certificate of this)",
      notes: [
        "Only possible while you are in Spain legally. Filing extends your current legal stay until a decision is made.",
        "Filing is online only, with a digital certificate, on the Ministry's electronic office (form MI-T; MI-F for family members).",
        "After approval you must register with Social Security; if you do not, the permit can be terminated. Permits longer than 6 months require a foreigner identity card (TIE).",
      ],
      sources: ["law", "filing", "faq"],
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
      { id: "ownership", title: "Proof of 100% ownership of the company (relationship length is then assumed)", sources: ["docsMain"] },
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
    { text: "Remote employees on this visa may opt for Spain's special tax regime for incoming workers (24% flat rate on employment income up to 600,000 €) if they were not Spanish tax residents in the previous 5 years.", sources: ["tax"] },
  ],
  limits: [
    "The law does not say whether the 20-day deadline counts working or calendar days.",
    "Official pages do not state whether income is assessed on 14 or 12 monthly payments; consulates publish the 14-payment figure.",
    "We found no official statement on whether years on this permit count towards long-term residence or citizenship.",
    "We have not verified whether freelancers on this permit qualify for the special tax regime.",
    "Real processing times vary and are not published.",
  ],
  sourceKeys: ["law", "faq", "docsMain", "docsFamily", "uge", "filing", "fee", "smi", "consulate", "tax"],
};

export function incomeThresholds(familyMembers) {
  const n = Math.max(0, familyMembers | 0);
  const share =
    INCOME_SHARE.applicant +
    (n >= 1 ? INCOME_SHARE.firstFamilyMember : 0) +
    (n > 1 ? (n - 1) * INCOME_SHARE.eachAdditional : 0);
  return {
    share,
    monthly14: Math.round(share * SMI_MONTHLY_14),
    monthly12: Math.round(share * SMI_MONTHLY_12),
  };
}
