// Every language in the registry must translate every string and keep every {placeholder}.
// A language marked "reviewed" must name who reviewed it and when.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { STRINGS } from "../scripts/i18n-strings.mjs";
import { LOCALE_INFO, DEFAULT_LOCALE, REVIEW_LOCALE } from "../assets/js/i18n/locales.js";
import * as I from "../assets/js/i18n.js";

const ph = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
const langs = Object.keys(LOCALE_INFO).filter((l) => l !== DEFAULT_LOCALE);

test("the language registry is valid", () => {
  assert.ok(LOCALE_INFO[DEFAULT_LOCALE] && LOCALE_INFO[REVIEW_LOCALE]);
  for (const [l, i] of Object.entries(LOCALE_INFO)) {
    assert.match(l, /^[a-z]{2}$/); assert.ok(["ltr", "rtl"].includes(i.dir)); assert.ok(i.intl && i.name);
    assert.ok(["source", "machine", "reviewed"].includes(i.review), l);
    if (i.review === "reviewed") assert.ok(i.reviewer && /^\d{4}-\d{2}-\d{2}$/.test(i.reviewedOn || ""), `${l}: reviewed needs reviewer and date`);
  }
});

for (const l of langs) {
  test(`${l}: catalog covers every string with the same placeholders`, async () => {
    assert.ok(existsSync(new URL(`../assets/js/i18n/${l}.js`, import.meta.url)), `missing catalog for ${l}`);
    await import(`../assets/js/i18n/${l}.js`);
    I.setLocale(l);
    const missing = [], bad = [];
    for (const [id, en] of Object.entries(STRINGS)) {
      const tr = I.t(id, "\u0000", new Proxy({}, { get: (_, k) => `{${String(k)}}` }));
      if (tr === "\u0000" || !tr.trim()) missing.push(id);
      else if (ph(tr) !== ph(en)) bad.push(id);
    }
    I.setLocale(DEFAULT_LOCALE);
    assert.deepEqual(missing, [], `${l}: untranslated`);
    assert.deepEqual(bad, [], `${l}: placeholders differ`);
  });

  test(`${l}: static pages mirror the English ones`, () => {
    const dir = new URL(`../src/pages-${l}/`, import.meta.url);
    assert.ok(existsSync(dir), `missing src/pages-${l}`);
    for (const f of readdirSync(new URL("../src/pages/", import.meta.url))) {
      const en = readFileSync(new URL(`../src/pages/${f}`, import.meta.url), "utf8");
      const tr = readFileSync(new URL(f, dir), "utf8");
      for (const pat of [/</g, /\bid="/g, /\bname="/g, /\bvalue="/g, /\bhref="/g])
        assert.equal((tr.match(pat) || []).length, (en.match(pat) || []).length, `${l}/${f} ${pat}`);
      for (const m of tr.matchAll(/href="(\/[^"]*)"/g)) assert.ok(m[1].startsWith(`/${l}/`) || m[1] === `/${l}` || m[1] === `/${l}/` || m[1].startsWith("/assets"), `${l}/${f}: link ${m[1]}`);
    }
  });
}

test("formats follow the language", () => {
  I.setLocale("es"); assert.match(I.eur(2572), /2572\s?€|2\.572\s?€/);
  I.setLocale("en"); assert.equal(I.eur(2572), "€2,572");
  assert.equal(I.href("/start", "es"), "/es/start"); assert.equal(I.href("/", "es"), "/es"); assert.equal(I.href("/start", "en"), "/start");
});
