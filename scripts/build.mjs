// Static site builder. No dependencies. Run: npm run build
// - Wraps every src/pages/**/*.html fragment in the shared layout.
// - Generates data-driven pages (routes, countries) from the same data modules the app uses.
// Output is written to the repository root and committed, so hosting needs no build step.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { COUNTRIES, FACT_SOURCES, DATA_FETCHED, LANGUAGES } from "../assets/js/data/countries.js";
import * as DNV from "../assets/js/data/route-es-dnv.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://crossing.express";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const NAV = [
  ["/routes", "Routes"],
  ["/countries", "Countries"],
  ["/how-it-works", "How it works"],
];

function layout({ title, description, path, body, scripts = [], noindex = false }) {
  const nav = NAV.map(([href, label]) => `<a href="${href}"${href === path ? ' aria-current="page"' : ""}>${label}</a>`).join("\n        ");
  const fullTitle = path === "/" ? title : `${title} — Crossing`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ""}<link rel="canonical" href="${SITE}${path === "/" ? "/" : path}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${path}">
<meta name="theme-color" content="#fbfaf7">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/css/site.css">
<script type="module" src="/assets/js/common.js"></script>
${scripts.map((s) => `<script type="module" src="${s}"></script>`).join("\n")}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="/">Crossing</a>
    <button class="menu-toggle" aria-expanded="false" aria-controls="site-nav">Menu</button>
    <nav class="nav" id="site-nav" aria-label="Main">
        ${nav}
        <a href="/case" data-if-case class="hidden">My cases</a>
        <a class="btn" href="/start">Start your case</a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap cols">
    <div>
      <p><strong>Crossing</strong> — plan your move abroad, step by step.</p>
      <p class="small">Information, not legal advice. Automated results are preliminary until a qualified lawyer reviews them.</p>
    </div>
    <div>
      <ul>
        <li><a href="/how-it-works">How it works</a></li>
        <li><a href="/how-it-works#pricing">Pricing</a></li>
        <li><a href="/privacy">Privacy</a></li>
        <li><a href="/terms">Terms</a></li>
        <li><a href="mailto:hello@crossing.express">hello@crossing.express</a></li>
      </ul>
      <p class="small" style="margin-top:12px">Registered agent <a href="https://aiagentid.org/registry/v1/00000000000004.html" rel="noopener">aiid:00000000000004</a></p>
    </div>
  </div>
</footer>
</body>
</html>
`;
}

function out(path, html) {
  const file = path === "/" ? "index.html" : path.replace(/^\//, "") + ".html";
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
for (const file of walk(join(ROOT, "src/pages"))) {
  const raw = readFileSync(file, "utf8");
  const meta = {};
  const body = raw.replace(/^<!--\s*([\s\S]*?)-->\s*/, (_, block) => {
    for (const line of block.split("\n")) {
      const m = line.match(/^\s*(\w+):\s*(.+)$/);
      if (m) meta[m[1]] = m[2].trim();
    }
    return "";
  });
  const rel = relative(join(ROOT, "src/pages"), file).replace(/\.html$/, "");
  const path = meta.path || (rel === "index" ? "/" : "/" + rel);
  const html = layout({
    title: meta.title, description: meta.description, path, body,
    scripts: meta.scripts ? meta.scripts.split(",").map((s) => s.trim()) : [],
    noindex: meta.noindex === "true",
  });
  written.push(out(path === "/404" ? "/404" : path, html));
  if (meta.noindex !== "true") sitemap.push(path);
}

/* ---------- 2. Route page (Spain DNV) ---------- */
const S = DNV.SOURCES;
const srcLinks = (keys) => keys.map((k) => `<a href="${esc(S[k].url)}" rel="noopener" target="_blank">${esc(S[k].short)}</a>`).join(" · ");
const th0 = DNV.incomeThresholds(0);
const R = DNV.ROUTE;

const routeBody = `
<div class="wrap">
  <p class="eyebrow"><a href="/routes">Routes</a> / Spain</p>
  <div class="read">
    <h1>${esc(R.name)}</h1>
    <p class="lead">${esc(R.summary)}</p>
    <p><span class="chip ok">Verified against official sources</span> <span class="muted small">Last checked ${fmtDate(DNV.LAST_VERIFIED)}</span></p>
    <div class="actions" style="margin:24px 0 8px"><a class="btn large" href="/start">Check if you qualify</a></div>
    <p class="small muted">Free. Takes about 5 minutes. Your answers stay in your browser.</p>
  </div>

  <section class="read" style="margin-top:48px">
    <h2>Who it is for</h2>
    <ul class="plain">${R.whoFor.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>
    <p class="small muted">Legal basis: ${esc(R.legalBasis)}.</p>
  </section>

  <section class="read">
    <h2>Requirements</h2>
    <ul class="checks">
      ${R.requirements.map((r, i) => `<li><span class="ico na">${i + 1}</span><div><div class="t">${esc(r.title)}</div><div class="d">${esc(r.detail)}</div><div class="src">Source: ${srcLinks(r.sources)}</div></div></li>`).join("\n      ")}
    </ul>
  </section>

  <section class="read">
    <h2>Minimum income</h2>
    <p>The requirement is a percentage of Spain's monthly minimum wage (SMI): 200% for you, plus 75% for the first family member and 25% for each additional one. Amounts are gross monthly income from work.</p>
    <div class="table-wrap"><table>
      <thead><tr><th>Household</th><th>Share of SMI</th>${DNV.SMI_TABLE.map((r) => `<th>${r.year}<br><span class="small muted">SMI €${r.monthly.toLocaleString("en-GB")}/month, from ${fmtDate(r.from)}</span></th>`).join("")}</tr></thead>
      <tbody>
        ${[[0, "You alone", "200%"], [1, "You + 1 family member", "275%"], [2, "You + 2 family members", "300%"], [3, "You + 3 family members", "325%"]].map(([n, label, pct]) => `<tr><td>${label}</td><td>${pct}</td>${DNV.SMI_TABLE.map((r) => `<td class="num">€${Math.round(DNV.shareFor(n) * r.monthly).toLocaleString("en-GB")}</td>`).join("")}</tr>`).join("\n        ")}
      </tbody>
    </table></div>
    <p class="small muted" style="margin-top:10px">Consulates publish these monthly figures (for example €2,442 for one person in 2026). The UGE-CE publishes no euro amount, and no official source uses annual SMI ÷ 12 — keep a margin anyway. Which year's figure applies to an application filed in one year and decided in the next is not stated; ask a lawyer. Savings can top up (not replace) income from work for the whole validity requested — up to 36 months for a permit from Spain. Source: ${srcLinks(["smi", "smi2027", "consulateTable", "faq", "docsMain"])}</p>
  </section>

  <section>
    <h2 class="read">Two ways to apply</h2>
    <div class="grid2">
      ${["consulate", "inSpain"].map((k) => { const P = R.paths[k]; return `<div class="panel"><h3>${esc(P.title)}</h3><dl class="kv"><dt>Validity</dt><dd>${esc(P.validity)}</dd><dt>Decision</dt><dd>${esc(P.decision)}</dd></dl><ul class="plain" style="margin-top:14px">${P.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul><div class="src">Source: ${srcLinks(P.sources)}</div></div>`; }).join("")}
    </div>
  </section>

  <section class="read">
    <h2>Documents</h2>
    <p>All applicants:</p>
    <ul class="plain">${R.documents.common.map((d) => `<li>${esc(d.title)}</li>`).join("")}</ul>
    <p>Employees also need:</p>
    <ul class="plain">${R.documents.employee.map((d) => `<li>${esc(d.title)}</li>`).join("")}</ul>
    <p>Freelancers also need:</p>
    <ul class="plain">${R.documents.freelancer.map((d) => `<li>${esc(d.title)}</li>`).join("")}</ul>
    <p>Family members:</p>
    <ul class="plain">${R.documents.family.map((d) => `<li>${esc(d.title)}</li>`).join("")}</ul>
    <p class="small muted">Foreign public documents must be legalised or apostilled and translated into Spanish by a sworn translator. Consulates may ask for more. Source: ${srcLinks(["docsMain", "docsFamily"])}</p>
  </section>

  <section class="read">
    <h2>Fees</h2>
    <p>Filing in Spain with the UGE-CE: €${DNV.FEES.ugeInitialEUR.toFixed(2)} per applicant (form 790, code 038), including each family member. Consular visa fees depend on your nationality and the consulate. Source: ${srcLinks(["faq", "fee", "consulate"])}</p>
  </section>

  <section class="read">
    <h2>Also worth knowing</h2>
    <ul class="plain">${R.facts.map((f) => `<li>${esc(f.text)} <span class="src">(${srcLinks(f.sources)})</span></li>`).join("")}</ul>
  </section>

  <section class="read">
    <h2>What we could not verify</h2>
    <div class="notice warn"><ul class="plain" style="margin:0">${R.limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>
  </section>

  <section class="read">
    <h2>Official sources</h2>
    <ol class="plain">${R.sourceKeys.map((k) => `<li><a href="${esc(S[k].url)}" rel="noopener" target="_blank">${esc(S[k].title)}</a> <span class="muted small">— ${esc(S[k].publisher)}</span></li>`).join("")}</ol>
    <p class="small muted">This page summarises official information for planning purposes. It is not legal advice and does not guarantee a decision. Rules change — always check the official sources and your consulate before applying.</p>
  </section>

  <section class="read">
    <div class="panel"><h3>See what applies to you</h3><p>Answer a few questions to get your personal checklist, missing documents and a step-by-step plan.</p><a class="btn" href="/start">Start your case</a></div>
  </section>
</div>`;

written.push(out("/routes/spain-digital-nomad", layout({
  title: "Spain Digital Nomad Visa: requirements, income, documents",
  description: `Spain's residence for international remote workers: who qualifies, the minimum income (€${th0.monthly.toLocaleString("en-GB")}/month for one person in ${th0.year}), documents, fees and how to apply — checked against official sources.`,
  path: "/routes/spain-digital-nomad", body: routeBody,
})));
sitemap.push("/routes/spain-digital-nomad");

/* ---------- 3. Countries page ---------- */
const langNames = (ls) => ls.map((l) => LANGUAGES[l] || l).join(", ");
const countryRows = COUNTRIES.map((c) => `<tr>
  <td><strong>${esc(c.name)}</strong></td>
  <td>${c.code === "ES" ? '<a href="/routes/spain-digital-nomad">1 verified route</a>' : '<span class="muted">Not yet verified</span>'}</td>
  <td>${c.eu ? "EU" : c.schengen ? "Schengen, not EU" : "—"}</td>
  <td>${esc(langNames(c.languages))}</td>
  <td>${esc(c.climate.join(" / "))}</td>
  <td class="num">${Math.round(c.priceLevel * 100)} <span class="muted small">(${c.priceYear})</span></td>
  <td class="num">${c.homicide == null ? '<span class="muted">no data</span>' : `${c.homicide.toFixed(1)} <span class="muted small">(${c.homicideYear})</span>`}</td>
  <td>${c.portal ? `<a href="${esc(c.portal)}" rel="noopener" target="_blank">Official site</a>` : '<span class="muted">—</span>'}</td>
</tr>`).join("\n");

const countriesBody = `
<div class="wrap">
  <div class="read">
    <h1>Countries</h1>
    <p class="lead">Basic, sourced facts for ${COUNTRIES.length} common destinations — and which ones have a residence route verified by Crossing.</p>
    <p>We do not rank countries with a single score: what makes a country right depends on your situation. <a href="/start">Start your case</a> to see which countries fit you and where you can legally go.</p>
  </div>
  <section style="margin-top:32px">
    <div class="table-wrap"><table>
      <thead><tr><th>Country</th><th>Crossing routes</th><th>EU</th><th>Official languages</th><th>Climate</th><th>Price level<br><span class="muted">USA = 100</span></th><th>Homicides<br><span class="muted">per 100k</span></th><th>Immigration</th></tr></thead>
      <tbody>${countryRows}</tbody>
    </table></div>
  </section>
  <section class="read">
    <h2>About these numbers</h2>
    <ul class="plain">
      <li><strong>Price level</strong> compares general prices with the United States (= 100), using the World Bank's purchasing power parity conversion factor divided by the market exchange rate. It is an economy-wide measure, not the cost of rent in a particular city. <a href="${FACT_SOURCES.priceLevel.url}" rel="noopener" target="_blank">Source</a>.</li>
      <li><strong>Homicides</strong> are intentional homicides per 100,000 people (UNODC, via the World Bank), latest year available. It is one objective safety indicator, not a full picture. <a href="${FACT_SOURCES.homicide.url}" rel="noopener" target="_blank">Source</a>.</li>
      <li><strong>Climate</strong> is a broad description of where most people live.</li>
      <li><strong>Immigration</strong> links to the official government portal. For countries marked "Not yet verified", Crossing has not checked the legal routes — do not rely on this site for them.</li>
    </ul>
    <p class="small muted">Data fetched ${fmtDate(DATA_FETCHED)}.</p>
  </section>
</div>`;

written.push(out("/countries", layout({
  title: "Countries: facts and verified residence routes",
  description: "Official languages, EU status, price level, homicide rate and official immigration portals for 32 destinations — with sources.",
  path: "/countries", body: countriesBody,
})));
sitemap.push("/countries");

/* ---------- 4. Routes index ---------- */
const routesBody = `
<div class="wrap read">
  <h1>Residence routes</h1>
  <p class="lead">A route is a specific legal way to live in a country — a visa or residence permit with its own requirements.</p>
  <p>We publish a route only after checking every requirement against official government sources, and we show the date of the last check. We would rather publish one route you can rely on than fifty you cannot.</p>
  <section style="margin-top:32px">
    <a class="panel" href="/routes/spain-digital-nomad" style="display:block;text-decoration:none;color:inherit">
      <span class="chip ok">Verified · ${fmtDate(DNV.LAST_VERIFIED)}</span>
      <h2 style="margin-top:12px">${esc(R.name)}</h2>
      <p class="muted" style="margin:0">${esc(R.summary)}</p>
    </a>
  </section>
  <section>
    <h2>Next in verification</h2>
    <p>Routes we are preparing. They are not available in the case planner until verified.</p>
    <ul class="plain">
      <li>Spain — non-lucrative residence (financial means, no work)</li>
      <li>Portugal — residence for remote work</li>
      <li>EU citizens moving within the EU — registration steps by country</li>
    </ul>
    <p><a href="mailto:hello@crossing.express?subject=Route%20request">Tell us which route you need</a></p>
  </section>
</div>`;
written.push(out("/routes", layout({
  title: "Residence routes", description: "Residence routes verified against official government sources, with requirements, documents and the date of the last check.",
  path: "/routes", body: routesBody,
})));
sitemap.push("/routes");

/* ---------- 5. sitemap + robots ---------- */
writeFileSync(join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.filter((p) => p !== "/404").map((p) => `  <url><loc>${SITE}${p === "/" ? "/" : p}</loc></url>`).join("\n")}
</urlset>
`);
writeFileSync(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /review\nSitemap: ${SITE}/sitemap.xml\n`);

console.log("Built:", written.join(", "));
