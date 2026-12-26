// Destination countries and the facts Crossing uses to compare them.
// Only objective, sourced facts are used. No composite "index" is computed.
//
// priceLevel: price level ratio = PPP conversion factor (GDP, LCU per international $)
//   divided by the official exchange rate (LCU per US$). USA = 1.00.
//   World Bank indicators PA.NUS.PPP and PA.NUS.FCRF, same year, fetched 2026-12-26.
// homicide: intentional homicides per 100,000 people (UNODC via World Bank, VC.IHR.PSRC.P5),
//   most recent year available, fetched 2026-12-26.
// languages: official national languages (ISO 639-1).
// climate: broad description of where most people live (not a precise classification).
// portal: official government immigration portal (checked 2026-12-26). null = not verified.

export const DATA_FETCHED = "2026-12-26";

export const FACT_SOURCES = {
  priceLevel: {
    title: "World Bank — PPP conversion factor (PA.NUS.PPP) and official exchange rate (PA.NUS.FCRF)",
    url: "https://data.worldbank.org/indicator/PA.NUS.PPP",
  },
  homicide: {
    title: "World Bank / UNODC — Intentional homicides per 100,000 people (VC.IHR.PSRC.P5)",
    url: "https://data.worldbank.org/indicator/VC.IHR.PSRC.P5",
  },
  eu: {
    title: "European Union — member countries",
    url: "https://european-union.europa.eu/principles-countries-history/eu-countries_en",
  },
  schengen: {
    title: "European Commission — Schengen area",
    url: "https://home-affairs.ec.europa.eu/policies/schengen/schengen-area_en",
  },
};

// [code, name, eu, schengen, languages, climate, priceLevel, priceYear, homicide, homicideYear, portal]
const ROWS = [
  ["ES", "Spain", true, true, ["es"], ["warm"], 0.645, 2025, 0.69, 2023, "https://www.inclusion.gob.es/web/unidadgrandesempresas/teletrabajadores"],
  ["PT", "Portugal", true, true, ["pt"], ["warm"], 0.604, 2025, 0.72, 2022, "https://aima.gov.pt"],
  ["DE", "Germany", true, true, ["de"], ["temperate"], 0.802, 2025, 0.91, 2023, "https://www.make-it-in-germany.com/en/"],
  ["NL", "Netherlands", true, true, ["nl"], ["temperate"], 0.844, 2025, 0.69, 2023, "https://ind.nl/en"],
  ["FR", "France", true, true, ["fr"], ["temperate", "warm"], 0.766, 2025, 1.34, 2023, "https://france-visas.gouv.fr"],
  ["IT", "Italy", true, true, ["it"], ["warm", "temperate"], 0.69, 2025, 0.57, 2023, "https://vistoperitalia.esteri.it"],
  ["GR", "Greece", true, true, ["el"], ["warm"], 0.595, 2025, 0.84, 2023, "https://migration.gov.gr/en/"],
  ["CY", "Cyprus", true, false, ["el", "tr"], ["warm"], 0.647, 2025, 0.82, 2023, "https://www.gov.cy/moi/"],
  ["MT", "Malta", true, true, ["mt", "en"], ["warm"], 0.663, 2025, 0.56, 2023, "https://identita.gov.mt"],
  ["HR", "Croatia", true, true, ["hr"], ["warm", "temperate"], 0.532, 2025, 0.67, 2023, null],
  ["EE", "Estonia", true, true, ["et"], ["cold"], 0.661, 2025, 1.54, 2023, "https://www.politsei.ee/en"],
  ["IE", "Ireland", true, false, ["en", "ga"], ["temperate"], 0.848, 2025, 0.65, 2023, "https://www.irishimmigration.ie"],
  ["GB", "United Kingdom", false, false, ["en"], ["temperate"], 0.892, 2025, 1.12, 2021, "https://www.gov.uk/browse/visas-immigration"],
  ["CH", "Switzerland", false, true, ["de", "fr", "it"], ["temperate", "cold"], 1.12, 2025, 0.6, 2023, "https://www.sem.admin.ch/en"],
  ["CA", "Canada", false, false, ["en", "fr"], ["cold", "temperate"], 0.834, 2025, 1.98, 2023, "https://www.canada.ca/en/immigration-refugees-citizenship.html"],
  ["US", "United States", false, false, ["en"], ["temperate", "warm"], 1.0, 2025, 5.76, 2023, "https://www.uscis.gov"],
  ["MX", "Mexico", false, false, ["es"], ["warm"], 0.537, 2025, 24.86, 2023, "https://www.gob.mx/inm"],
  ["AR", "Argentina", false, false, ["es"], ["temperate", "warm"], 0.458, 2025, 4.49, 2023, "https://www.argentina.gob.ar/interior/migraciones"],
  ["UY", "Uruguay", false, false, ["es"], ["temperate"], 0.658, 2025, 11.25, 2023, "https://www.gub.uy/ministerio-relaciones-exteriores/"],
  ["CR", "Costa Rica", false, false, ["es"], ["tropical"], 0.591, 2025, 17.75, 2023, "https://www.migracion.go.cr"],
  ["AE", "United Arab Emirates", false, false, ["ar"], ["hot"], 0.63, 2025, 0.69, 2022, "https://icp.gov.ae/en/"],
  ["GE", "Georgia", false, false, ["ka"], ["temperate", "warm"], 0.338, 2025, 2.03, 2019, "https://sda.gov.ge/?lang=en"],
  ["RS", "Serbia", false, false, ["sr"], ["temperate"], 0.45, 2025, 1.31, 2023, "https://www.mfa.gov.rs/en/citizens/travel-serbia/visa-regime"],
  ["ME", "Montenegro", false, false, ["sr"], ["warm", "temperate"], 0.417, 2025, 0.79, 2023, "https://www.gov.me/en/mup"],
  ["TR", "Türkiye", false, false, ["tr"], ["warm", "temperate"], 0.411, 2025, 3.23, 2023, "https://en.goc.gov.tr"],
  ["TH", "Thailand", false, false, ["th"], ["tropical"], 0.307, 2025, null, null, "https://www.immigration.go.th"],
  ["MY", "Malaysia", false, false, ["ms"], ["tropical"], 0.316, 2025, 0.73, 2023, "https://www.imi.gov.my"],
  ["ID", "Indonesia", false, false, ["id"], ["tropical"], 0.287, 2025, 0.3, 2022, "https://www.imigrasi.go.id"],
  ["JP", "Japan", false, false, ["ja"], ["temperate"], 0.649, 2025, 0.23, 2023, "https://www.isa.go.jp/en/"],
  ["SG", "Singapore", false, false, ["en", "ms", "zh", "ta"], ["tropical"], 0.605, 2025, 0.07, 2023, "https://www.ica.gov.sg"],
  ["AU", "Australia", false, false, ["en"], ["warm", "temperate"], 0.901, 2025, 0.85, 2023, "https://immi.homeaffairs.gov.au"],
  ["NZ", "New Zealand", false, false, ["en"], ["temperate"], 0.856, 2025, 1.46, 2022, "https://www.immigration.govt.nz"],
];

export const COUNTRIES = ROWS.map(
  ([code, name, eu, schengen, languages, climate, priceLevel, priceYear, homicide, homicideYear, portal]) => ({
    code, name, eu, schengen, languages, climate,
    priceLevel, priceYear, homicide, homicideYear, portal,
  })
);

export const byCode = Object.fromEntries(COUNTRIES.map((c) => [c.code, c]));

// EU free movement applies to citizens of the EU, EEA (Iceland, Liechtenstein, Norway) and Switzerland.
export const EU = ["AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"];
export const EEA_EXTRA = ["IS", "LI", "NO"];
export const FREE_MOVEMENT = new Set([...EU, ...EEA_EXTRA, "CH"]);

// Destinations where an EU/EEA/Swiss citizen can live under free movement rules.
export function hasFreeMovementIn(destCode) {
  return FREE_MOVEMENT.has(destCode);
}

export const LANGUAGES = {
  en: "English", es: "Spanish", pt: "Portuguese", de: "German", fr: "French", it: "Italian",
  nl: "Dutch", el: "Greek", tr: "Turkish", mt: "Maltese", hr: "Croatian", et: "Estonian",
  ga: "Irish", ar: "Arabic", ka: "Georgian", sr: "Serbian", th: "Thai", ms: "Malay",
  id: "Indonesian", ja: "Japanese", zh: "Chinese", ta: "Tamil", ru: "Russian", uk: "Ukrainian",
  pl: "Polish", hi: "Hindi",
};

// All ISO 3166-1 alpha-2 codes, for nationality and residence pickers (names via Intl.DisplayNames).
export const ISO_CODES = (
  "AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI XK KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW"
).split(" ");
