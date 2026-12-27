// Loaded first by every page script: picks the language from <html lang> and loads its catalog.
// A new language needs no change here — only an entry in i18n/locales.js and a catalog file.
import { setLocale, LOCALES, locale } from "./i18n.js";
const lang = (document.documentElement.lang || "en").slice(0, 2);
setLocale(lang);
if (locale() !== "en" && LOCALES.includes(lang)) {
  try { await import(`./i18n/${lang}.js`); } catch { setLocale("en"); }
}
