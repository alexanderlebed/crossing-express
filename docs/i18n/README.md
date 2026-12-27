# Languages

Crossing has one legal base and one engine for every language. A translation changes the words, never the rules, conditions or result. Only the official legislation has legal force; the site says so in every language.

## How it works

- English is the source. Every visible string is `t("id", "English text", params)` in code, so English is always complete.
- Each other language is a catalog `assets/js/i18n/<code>.js` that maps the same ids to its text, plus a folder `src/pages-<code>/` with the static pages.
- `assets/js/i18n/locales.js` is the registry: name, Intl tag (dates, numbers, currency), text direction (`ltr`/`rtl`) and review status.
- Case data is stored as codes (`remote_employee`, `ES`, `2027-03`), never as translated text. The client works in their language; the lawyer opens the same case in Spanish (`REVIEW_LOCALE`). Free text typed by the client or the reviewer is shown as written.

## Add a language (no code changes)

1. Add an entry to `assets/js/i18n/locales.js`, with `review: "machine"` until a person checks it.
2. Create `assets/js/i18n/<code>.js` (see `es.js`). List all strings with `node scripts/i18n-strings.mjs strings.json`.
3. Create `src/pages-<code>/` from `src/pages/`, with links prefixed `/<code>/`.
4. Use the terms in `glossary.json`; add a column for the new language.
5. `npm test` fails until every string is translated with the same `{placeholders}` and every page mirrors the English markup. `npm run build:site` then publishes `/<code>/…` with hreflang links, `<html dir>` and the language switch.

For right-to-left languages set `dir: "rtl"`; the CSS uses logical properties (`margin-inline-start`, `text-align: start`), and numbers stay left-to-right.

## Review status

- `machine`: translated by AI, not checked by a person. Every page shows a line in the footer, and the English version prevails.
- `reviewed`: checked by a named person on a date (`reviewer`, `reviewedOn` are required; the tests enforce it).

Current: English (source), Spanish (machine — the reference for other translations, to be checked by the lawyer), Russian (machine).
Next (stage 2): Arabic, Portuguese, Chinese, French.
