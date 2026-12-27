// Minimal i18n. English text stays in the code as the default; other languages override it by id.
//   t("income.met", "{inc} per month meets the minimum of {min}.", { inc, min })
// Works in the browser and in Node (tests run in English).

import { LOCALE_INFO, DEFAULT_LOCALE } from "./i18n/locales.js";

const CATALOGS = { en: {} };
let LOCALE = DEFAULT_LOCALE;

export const LOCALES = Object.keys(LOCALE_INFO);
export const LOCALE_NAMES = Object.fromEntries(LOCALES.map((l) => [l, LOCALE_INFO[l].name]));
const intl = () => (LOCALE_INFO[LOCALE] || LOCALE_INFO.en).intl;
export const dir = (l = LOCALE) => (LOCALE_INFO[l] || {}).dir || "ltr";
export const localeInfo = (l = LOCALE) => LOCALE_INFO[l] || LOCALE_INFO.en;

export function registerCatalog(locale, catalog) { CATALOGS[locale] = { ...(CATALOGS[locale] || {}), ...catalog }; }
export function setLocale(l) { LOCALE = LOCALES.includes(l) ? l : DEFAULT_LOCALE; }
export const locale = () => LOCALE;
// Site path in the current language: /start → /es/start for Spanish; English has no prefix.
export const href = (p, l = LOCALE) => (l === DEFAULT_LOCALE ? p : p === "/" ? `/${l}` : `/${l}${p}`);
export const hasCatalog = (l) => l === DEFAULT_LOCALE || !!CATALOGS[l];

export function t(id, en, params = {}) {
  const tpl = (CATALOGS[LOCALE] && CATALOGS[LOCALE][id]) ?? en;
  return String(tpl).replace(/\{(\w+)\}/g, (_, k) => (params[k] == null ? "" : String(params[k])));
}

export const eur = (n) => {
  try { return new Intl.NumberFormat(intl(), { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)); }
  catch { return "€" + Math.round(Number(n) || 0); }
};
export const num = (n, opts) => { try { return new Intl.NumberFormat(intl(), opts).format(n); } catch { return String(n); } };
export const day = (iso) => {
  try {
    return new Date(String(iso).slice(0, 10) + "T00:00:00Z").toLocaleDateString(intl(), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  } catch { return String(iso); }
};
export const shortDate = (iso) => {
  try { return new Date(iso).toLocaleDateString(intl(), { day: "numeric", month: "short", year: "numeric" }); } catch { return String(iso ?? ""); }
};
export function country(code) {
  if (!code) return "";
  if (code === "XK") return t("country.XK", "Kosovo");
  try { return new Intl.DisplayNames([intl()], { type: "region" }).of(code) || code; } catch { return String(code); }
}
