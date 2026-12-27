// Registry of interface languages. Adding a language = add an entry here, a catalog file
// assets/js/i18n/<code>.js (registerCatalog) and, for static pages, a folder src/pages-<code>/.
// No other code changes. English is the source language; all others translate it.
//   intl:   BCP 47 tag used for dates, numbers and currency (Intl API)
//   dir:    "ltr" or "rtl" (Arabic, Hebrew, Persian…) — written to <html dir>
//   review: "source" | "machine" (translated by AI, not yet checked by a person) | "reviewed" (checked by a named person)
//   reviewer/reviewedOn: required when review === "reviewed"
// The order of entries is the order of the language switcher in the header.
export const LOCALE_INFO = {
  es: { name: "Español", intl: "es-ES", dir: "ltr", review: "machine" },
  en: { name: "English", intl: "en-GB", dir: "ltr", review: "source" },
  ru: { name: "Русский", intl: "ru-RU", dir: "ltr", review: "machine" },
};
export const DEFAULT_LOCALE = "en";
// The language the lawyer reviews in. Case data is stored as codes, never as translated text,
// so the same case renders in any language.
export const REVIEW_LOCALE = "es";
