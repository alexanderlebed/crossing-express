// Static site builder. No dependencies. Run: npm run build
// - Wraps every src/pages/**/*.html fragment in the shared layout.
// - Generates data-driven pages (routes, countries) from the same data modules the app uses.
// Output is written to the repository root and committed, so hosting needs no build step.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import * as DNV from "../assets/js/data/route-es-dnv.js";
import { t, setLocale, href, eur, num, day } from "../assets/js/i18n.js";
import { LOCALE_INFO, DEFAULT_LOCALE } from "../assets/js/i18n/locales.js";
import { existsSync } from "node:fs";

// A language is published when it has a catalog and a folder of static pages. Nothing else to change.
const AVAILABLE = [];
for (const l of Object.keys(LOCALE_INFO)) {
  if (l === DEFAULT_LOCALE) { AVAILABLE.push(l); continue; }
  const cat = new URL(`../assets/js/i18n/${l}.js`, import.meta.url);
  if (existsSync(cat) && existsSync(new URL(`../src/pages-${l}`, import.meta.url))) { await import(cat); AVAILABLE.push(l); }
}
const PAGE_LANGS = () => AVAILABLE;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://crossing.express";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// Every visible string goes through the catalog (English default here); languages come from the registry.
const UI = (lang) => { setLocale(lang); return {
  req: t("layout.req", "Requirements"), how: t("layout.how", "How it works"), my: t("layout.my", "My cases"), start: t("layout.start", "Start your case"),
  skip: t("layout.skip", "Skip to content"), menu: t("layout.menu", "Menu"), langs: t("layout.langs", "Language"),
  tagline: t("layout.tagline", "Crossing — your case for Spain's residence for international remote workers, requirement by requirement."),
  notAdvice: t("layout.notAdvice", "Information, not legal advice. Automated results are preliminary until a qualified lawyer reviews them."),
  legalForce: t("layout.legalForce", "Only the official legislation has legal force. Texts on Crossing, in any language, summarise it and may be out of date."),
  machine: t("layout.machine", "This page was translated by AI and has not yet been checked by a person. If it differs from the English version, the English version prevails."),
  pricing: t("layout.pricing", "Pricing"), privacy: t("layout.privacy", "Privacy"), terms: t("layout.terms", "Terms"),
  registry: t("layout.registry", "Crossing in the AI Agent ID registry:"),
}; };
const P = (lang, path) => href(path, lang);
const LANGS = Object.keys(LOCALE_INFO);
// The English path of a page in any language.
const basePath = (path) => path.replace(new RegExp(`^/(${LANGS.filter((l) => l !== DEFAULT_LOCALE).join("|")})(/|$)`), "/");

function layout({ title, description, path, body, scripts = [], noindex = false, lang = "en" }) {
  const u = UI(lang);
  const base = basePath(path);
  const info = LOCALE_INFO[lang];
  const nav = [["/routes/spain-digital-nomad", u.req], ["/how-it-works", u.how]]
    .map(([href, label]) => `<a href="${P(lang, href)}"${P(lang, href) === path ? ' aria-current="page"' : ""}>${label}</a>`).join("\n        ");
  const fullTitle = basePath(path) === "/" ? title : `${title} — Crossing`;
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${info.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ""}<link rel="canonical" href="${SITE}${path}">
${PAGE_LANGS(base).map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${P(l, base)}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${SITE}${base}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="${info.intl.replace("-", "_")}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/assets/img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Crossing">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#fbfaf7">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/css/site.css">
<script type="module" src="/assets/js/common.js"></script>
${scripts.map((x) => `<script type="module" src="${x}"></script>`).join("\n")}
</head>
<body>
<a class="skip" href="#main">${u.skip}</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="${P(lang, "/")}"><img src="/assets/img/logo-1x.webp" srcset="/assets/img/logo-1x.webp 1x, /assets/img/logo-2x.webp 2x" width="59" height="44" alt="">Crossing</a>
    <button class="menu-toggle" aria-expanded="false" aria-controls="site-nav">${u.menu}</button>
    <nav class="nav" id="site-nav" aria-label="Main">
        ${nav}
        <a href="${P(lang, "/case")}" data-if-case class="hidden">${u.my}</a>
        <span class="lang-switch" aria-label="${esc(u.langs)}">${PAGE_LANGS(base).map((l) => l === lang ? `<span aria-current="true" lang="${l}">${l.toUpperCase()}</span>` : `<a href="${P(l, base)}" hreflang="${l}" lang="${l}" title="${esc(LOCALE_INFO[l].name)}">${l.toUpperCase()}</a>`).join(" ")}</span>
        <a class="btn" href="${P(lang, "/start")}">${u.start}</a>
    </nav>
  </div>
</header>
<main id="main">
${info.review === "machine" ? `<div class="wrap"><p class="notice warn small" style="margin-top:16px">${esc(u.machine)}</p></div>\n` : ""}${body}
</main>
<footer class="site-footer">
  <div class="wrap cols">
    <div>
      <p>${esc(u.tagline).replace("Crossing", "<strong>Crossing</strong>")}</p>
      <p class="small">${esc(u.notAdvice)}</p>
      <p class="small">${esc(u.legalForce)}</p>
    </div>
    <div>
      <ul>
        <li><a href="${P(lang, "/how-it-works")}">${u.how}</a></li>
        <li><a href="${P(lang, "/how-it-works")}#pricing">${u.pricing}</a></li>
        <li><a href="${P(lang, "/privacy")}">${u.privacy}</a></li>
        <li><a href="${P(lang, "/terms")}">${u.terms}</a></li>
        <li><a href="mailto:hello@crossing.express">hello@crossing.express</a></li>
      </ul>
      <p class="small" style="margin-top:12px">${u.registry} <a href="https://aiagentid.org/registry/v1/00000000000004.html" rel="noopener">aiid:00000000000004</a></p>
    </div>
  </div>
</footer>
</body>
</html>
`;
}

function out(path, html) {
  const file = path === "/" ? "index.html" : /^\/[a-z]{2}$/.test(path) ? path.slice(1) + "/index.html" : path.replace(/^\//, "") + ".html";
  const full = join(ROOT, file);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, html);
  return file;
}

/* ---------- 1. Fragment pages ---------- */
function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") ? [p] : [];
  });
}

const written = [];
const sitemap = [];
for (const lang of AVAILABLE) {
  const dir = lang === DEFAULT_LOCALE ? "src/pages" : `src/pages-${lang}`;
  let files = [];
  try { files = walk(join(ROOT, dir)); } catch { continue; }
  for (const file of files) {
    const raw = readFileSync(file, "utf8");
    const meta = {};
    const body = raw.replace(/^<!--\s*([\s\S]*?)-->\s*/, (_, block) => {
      for (const line of block.split("\n")) {
        const m = line.match(/^\s*(\w+):\s*(.+)$/);
        if (m) meta[m[1]] = m[2].trim();
      }
      return "";
    });
    const rel = relative(join(ROOT, dir), file).replace(/\.html$/, "");
    const path = P(lang, meta.path || (rel === "index" ? "/" : "/" + rel));
    const html = layout({
      title: meta.title, description: meta.description, path, body, lang,
      scripts: meta.scripts ? meta.scripts.split(",").map((x) => x.trim()) : [],
      noindex: meta.noindex === "true",
    });
    written.push(out(path, html));
    if (meta.noindex !== "true" && !/\/404$/.test(path)) sitemap.push(path);
  }
}

/* ---------- 2. Route page (Spain DNV) ---------- */
const S = DNV.SOURCES;
const srcLinks = (keys) => keys.map((k) => `<a href="${esc(S[k].url)}" rel="noopener" target="_blank">${esc(S[k].short)}</a>`).join(" · ");
const th0 = DNV.incomeThresholds(0);
const R = DNV.ROUTE;

// Route page strings (English defaults; translations in the catalogs).
const RT = () => ({
  eyebrow: t("rp.eyebrow", "Spain"), matched: t("rp.matched", "Matched to official sources"),
  checked: (d) => t("rp.checked", "Last checked {d} by AI (Claude) · not yet reviewed by a lawyer", { d }),
  cta: t("rp.cta", "Check if you qualify"), ctaNote: t("rp.ctaNote", "Free. Takes about 5 minutes. Your answers stay in your browser."),
  who: t("rp.who", "Who it is for"), basis: t("rp.basis", "Legal basis"), reqs: t("rp.reqs", "Requirements"), source: t("rp.source", "Source"),
  ruleSource: (d) => t("rule.source", "Rule matched to the official source on {d} (AI, not a lawyer)", { d }),
  ruleLawyer: (name, d) => t("rule.lawyer", "Rule reviewed by {name} on {d}", { name, d }),
  ruleAi: t("rule.ai", "Rule prepared by AI, not yet matched line by line to the source"),
  income: t("rp.income", "Minimum income"),
  incomeP: t("rp.incomeP", "The requirement is a percentage of Spain's monthly minimum wage (SMI): 200% for you, plus 75% for the first family member and 25% for each additional one. Amounts are gross monthly income from work."),
  household: t("rp.household", "Household"), share: t("rp.share", "Share of SMI"),
  smiHead: (m, d) => t("rp.smiHead", "SMI {m}/month, from {d}", { m, d }),
  rows: [t("rp.row0", "You alone"), t("rp.row1", "You + 1 family member"), t("rp.row2", "You + 2 family members"), t("rp.row3", "You + 3 family members")],
  incomeNote: t("rp.incomeNote", "Consulates publish these monthly figures (for example €2,442 for one person in 2026). The UGE-CE publishes no euro amount, and no official source uses annual SMI ÷ 12 — keep a margin anyway. Which year's figure applies to an application filed in one year and decided in the next is not stated; ask a lawyer. Savings can top up (not replace) income from work \"for the whole validity of the authorisation\" (UGE-CE). The maximum validity is 1 year for a visa and 3 years for a permit from Spain; how savings are assessed, and whether a shorter validity can be requested, is not published — ask a lawyer."),
  two: t("rp.two", "Two ways to apply"), validity: t("rp.validity", "Validity"), decision: t("rp.decision", "Decision"),
  docs: t("rp.docs", "Documents"), all: t("rp.all", "All applicants:"), emp: t("rp.emp", "Employees also need:"), free: t("rp.free", "Freelancers also need:"),
  owner: t("rp.owner", "Company owners also need:"), fam: t("rp.fam", "Family members:"),
  docsNote: t("rp.docsNote", "Foreign public documents must be legalised or apostilled and translated into Spanish by a sworn translator. Consulates may ask for more."),
  fees: t("rp.fees", "Fees"),
  feesP: (fee) => t("rp.feesP", "Filing in Spain with the UGE-CE: {fee} per applicant (form 790, code 038), including each family member. Consular visa fees depend on your nationality and the consulate.", { fee }),
  also: t("rp.also", "Also worth knowing"), limits: t("rp.limits", "What we could not verify"), sources: t("rp.sources", "Official sources"),
  disclaimer: t("rp.disclaimer", "This page summarises official information for planning purposes. It is not legal advice and does not guarantee a decision. Rules change — always check the official sources and your consulate before applying."),
  seeH: t("rp.seeH", "See what applies to you"), seeP: t("rp.seeP", "Answer a few questions to get your personal checklist, missing documents and a step-by-step plan."),
  start: t("layout.start", "Start your case"),
  title: t("rp.title", "Spain Digital Nomad Visa: requirements, income, documents"),
  desc: (m, y) => t("rp.desc", "Spain's residence for international remote workers: who qualifies, the minimum income ({m}/month for one person in {y}), documents, fees and how to apply — checked against official sources.", { m, y }),
});

function routeBody(lang) {
  setLocale(lang);
  const L = RT();
  const fd = day;
  const ruleLine = (id) => { const rl = DNV.ruleFor(id); if (!rl) return ""; const st = rl.status === "source_checked" ? L.ruleSource(fd(rl.checked)) : rl.status === "lawyer_reviewed" ? L.ruleLawyer(esc(rl.lawyer.name), fd(rl.lawyer.date)) : L.ruleAi + (rl.note ? " — " + esc(t("rule.note." + id, rl.note)) : ""); return `<div class="src">${st}</div>`; };
  const src = (keys) => `${L.source}: ${srcLinks(keys)}`;
  const docList = (list) => `<ul class="plain">${list.map((d) => `<li>${esc(t("doc." + d.id, d.title))}</li>`).join("")}</ul>`;
  return `
<div class="wrap">
  <p class="eyebrow">${L.eyebrow}</p>
  <div class="read">
    <h1>${esc(t("route.es-dnv.name", R.name))}</h1>
    <p class="lead">${esc(t("route.es-dnv.summary", R.summary))}</p>
    <p><span class="chip ok">${L.matched}</span> <span class="muted small">${L.checked(fd(DNV.LAST_VERIFIED))}</span></p>
    <div class="actions" style="margin:24px 0 8px"><a class="btn large" href="${P(lang, "/start")}">${L.cta}</a></div>
    <p class="small muted">${L.ctaNote}</p>
  </div>

  <section class="read" style="margin-top:48px">
    <h2>${L.who}</h2>
    <ul class="plain">${R.whoFor.map((w, i) => `<li>${esc(t("route.whoFor." + i, w))}</li>`).join("")}</ul>
    <p class="small muted">${L.basis}: ${esc(R.legalBasis)}.</p>
  </section>

  <section class="read">
    <h2>${L.reqs}</h2>
    <ul class="checks">
      ${R.requirements.map((r, i) => `<li><span class="ico na">${i + 1}</span><div><div class="t">${esc(t(`req.${r.id}.title`, r.title))}</div><div class="d">${esc(t(`req.${r.id}.detail`, r.detail))}</div><div class="src">${src(r.sources)}</div>${ruleLine(r.id)}</div></li>`).join("\n      ")}
    </ul>
  </section>

  <section class="read" id="income">
    <h2>${L.income}</h2>
    <p>${L.incomeP}</p>
    <div class="table-wrap"><table>
      <thead><tr><th>${L.household}</th><th>${L.share}</th>${DNV.SMI_TABLE.map((r) => `<th>${r.year}<br><span class="small muted">${L.smiHead(eur(r.monthly), fd(r.from))}</span></th>`).join("")}</tr></thead>
      <tbody>
        ${[[0, "200%"], [1, "275%"], [2, "300%"], [3, "325%"]].map(([k, pct]) => `<tr><td>${L.rows[k]}</td><td>${num(Number(pct.replace("%", "")) / 100, { style: "percent" })}</td>${DNV.SMI_TABLE.map((r) => `<td class="num">${eur(DNV.shareFor(k) * r.monthly)}</td>`).join("")}</tr>`).join("\n        ")}
      </tbody>
    </table></div>
    <p class="small muted" style="margin-top:10px">${esc(L.incomeNote)} ${src(["smi", "smi2027", "consulateTable", "faq", "docsMain"])}</p>
  </section>

  <section>
    <h2 class="read">${L.two}</h2>
    <div class="grid2">
      ${["consulate", "inSpain"].map((k) => { const p = R.paths[k]; return `<div class="panel"><h3>${esc(t(`path.${k}.title`, p.title))}</h3><dl class="kv"><dt>${L.validity}</dt><dd>${esc(t(`path.${k}.validity`, p.validity))}</dd><dt>${L.decision}</dt><dd>${esc(t(`path.${k}.decision`, p.decision))}</dd></dl><ul class="plain" style="margin-top:14px">${p.notes.map((x, i) => `<li>${esc(t(`path.${k}.note.${i}`, x))}</li>`).join("")}</ul><div class="src">${src(p.sources)}</div></div>`; }).join("")}
    </div>
  </section>

  <section class="read">
    <h2>${L.docs}</h2>
    <p>${L.all}</p>${docList(R.documents.common)}
    <p>${L.emp}</p>${docList(R.documents.employee)}
    <p>${L.free}</p>${docList(R.documents.freelancer)}
    ${R.documents.owner ? `<p>${L.owner}</p>${docList(R.documents.owner)}` : ""}
    <p>${L.fam}</p>${docList(R.documents.family)}
    <p class="small muted">${L.docsNote} ${src(["docsMain", "docsFamily"])}</p>
  </section>

  <section class="read">
    <h2>${L.fees}</h2>
    <p>${L.feesP(num(DNV.FEES.ugeInitialEUR, { style: "currency", currency: "EUR", minimumFractionDigits: 2 }))} ${src(["faq", "fee", "consulate"])}</p>
  </section>

  <section class="read">
    <h2>${L.also}</h2>
    <ul class="plain">${R.facts.map((f, i) => `<li>${esc(t("fact." + i, f.text))} <span class="src">(${srcLinks(f.sources)})</span></li>`).join("")}</ul>
  </section>

  <section class="read">
    <h2>${L.limits}</h2>
    <div class="notice warn"><ul class="plain" style="margin:0">${R.limits.map((l, i) => `<li>${esc(t("limit." + i, l))}</li>`).join("")}</ul></div>
  </section>

  <section class="read">
    <h2>${L.sources}</h2>
    <ol class="plain">${R.sourceKeys.map((k) => `<li><a href="${esc(S[k].url)}" rel="noopener" target="_blank">${esc(S[k].title)}</a> <span class="muted small">— ${esc(S[k].publisher)}</span></li>`).join("")}</ol>
    <p class="small muted">${L.disclaimer}</p>
  </section>

  <section class="read">
    <div class="panel"><h3>${L.seeH}</h3><p>${L.seeP}</p><a class="btn" href="${P(lang, "/start")}">${L.start}</a></div>
  </section>
</div>`;
}

for (const lang of AVAILABLE) {
  const path = P(lang, "/routes/spain-digital-nomad");
  const body = routeBody(lang);
  const L = RT();
  written.push(out(path, layout({
    title: L.title, description: L.desc(eur(th0.monthly), th0.year), path, body, lang,
  })));
  sitemap.push(path);
}
setLocale("en");

/* ---------- 3. Countries and routes index: not published while Spain is the only verified route ---------- */
for (const p of ["countries.html", "routes.html"]) { try { unlinkSync(join(ROOT, p)); } catch {} }

/* ---------- 5. sitemap + robots ---------- */
writeFileSync(join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join("\n")}
</urlset>
`);
writeFileSync(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /review\nSitemap: ${SITE}/sitemap.xml\n`);

console.log("Built:", written.join(", "));
