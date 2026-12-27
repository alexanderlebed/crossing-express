import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, evaluateSpainDNV, factsHash, accessFor } from "../assets/js/engine.js";
import { incomeThresholds, smiFor } from "../assets/js/data/route-es-dnv.js";

const MID_2026 = "2026-06-01", LATE_2026 = "2026-12-27", Y2027 = "2027-03-01";

const base = {
  age: 34, citizenships: ["US"], residence: "US", residenceStatus: "citizen",
  work: "remote_employee", employerLocation: "abroad", relationshipMonths: 14, companyAge: "yes",
  qualification: "degree", income: 4000, savings: 10000, partner: false, children: 0, parents: 0,
  criminal: "none", languages: ["en"], climate: "warm", priorities: { safety: true, cost: true },
  remoteOnly: "yes", remoteAllowed: "yes", insurance: "private", socialSecurity: "employer",
};

test("income thresholds follow 200% / +75% / +25% of the monthly SMI 2026 (1,221 €)", () => {
  assert.equal(incomeThresholds(0, MID_2026).monthly, 2442);
  assert.equal(incomeThresholds(1, MID_2026).monthly, 3358); // 2.75 × 1221
  assert.equal(incomeThresholds(3, MID_2026).monthly, 3968); // 3.25 × 1221 = 3968.25
  assert.equal(incomeThresholds(0, MID_2026).monthly12, 2849); // margin only
  assert.equal(incomeThresholds(0, MID_2026).next, null);
});

test("SMI 2027 (RD 1013/2026, 1,286 €) applies from 1 January 2027 and is announced in advance", () => {
  assert.equal(smiFor("2026-12-31").monthly, 1221);
  assert.equal(smiFor("2027-01-01").monthly, 1286);
  assert.equal(incomeThresholds(0, Y2027).monthly, 2572);
  assert.equal(incomeThresholds(1, Y2027).monthly, 3537); // 2.75 × 1286 = 3536.5
  assert.equal(incomeThresholds(0, LATE_2026).next.monthly, 2572);
});

test("US remote employee with sufficient income appears to qualify", () => {
  const r = evaluateSpainDNV(base);
  assert.equal(r.status, "likely");
  assert.equal(r.path, "consulate");
  assert.equal(r.obstacles.length, 0);
});

test("EU citizen: permit not applicable, free movement instead", () => {
  const p = { ...base, citizenships: ["DE"], residence: "DE" };
  const r = evaluateSpainDNV(p);
  assert.equal(r.status, "not_applicable");
  const a = analyse(p);
  const es = a.countries.find((c) => c.code === "ES");
  assert.equal(es.access.kind, "free_movement");
  assert.equal(a.recommended, null);
});

test("low income without savings is not eligible", () => {
  const r = evaluateSpainDNV({ ...base, income: 1800, savings: 0 }, MID_2026);
  assert.equal(r.status, "not_eligible");
  assert.ok(r.obstacles.some((o) => o.id === "income"));
});

test("income above the monthly threshold meets it; annual ÷ 12 is only a margin", () => {
  const r = evaluateSpainDNV({ ...base, income: 2600 }, MID_2026);
  assert.equal(r.status, "likely");
  assert.match(r.checks.find((c) => c.id === "income").note, /margin/);
});

test("income between this year's and next year's threshold needs confirmation near the switch", () => {
  const r = evaluateSpainDNV({ ...base, income: 2500 }, LATE_2026);
  assert.equal(r.status, "possible");
  assert.equal(evaluateSpainDNV({ ...base, income: 2500, savings: 0 }, Y2027).status, "not_eligible");
});

test("savings top up income; a partial cover goes to a lawyer, never a hard verdict (audit 8, 18, 19)", () => {
  const p = { ...base, income: 2000, savings: 6000 }; // gap 442 × 12 = 5,304
  assert.equal(evaluateSpainDNV(p, MID_2026).status, "possible");
  const inSpain = { ...p, residence: "ES", residenceStatus: "visitor" }; // 442 × 36 = 15,912 > 6,000
  const r = evaluateSpainDNV(inSpain, MID_2026);
  assert.equal(r.status, "possible");
  assert.match(r.checks.find((c) => c.id === "income").note, /about 13 months/);
  assert.equal(evaluateSpainDNV({ ...p, savings: 0 }, MID_2026).status, "not_eligible");
  assert.equal(evaluateSpainDNV({ ...base, income: 0, savings: 500000 }, MID_2026).status, "not_eligible");
});

test("EU or Spanish family links and student switching become lawyer questions", () => {
  const eu = evaluateSpainDNV({ ...base, partner: true, familyEU: "eu", income: 5000 }, MID_2026);
  assert.equal(eu.status, "possible");
  assert.ok(eu.missing.some((m) => m.id === "eu-family"));
  const st = evaluateSpainDNV({ ...base, residence: "ES", residenceStatus: "temporary", permitType: "study" }, MID_2026);
  assert.ok(st.missing.some((m) => m.id === "switch"));
});

test("adding the optional familyEU field does not change hashes of older cases", () => {
  const withPartner = { ...base, partner: true };
  assert.equal(factsHash(withPartner), factsHash({ ...withPartner, familyEU: null }));
  assert.notEqual(factsHash(withPartner), factsHash({ ...withPartner, familyEU: "eu" }));
});

test("family raises the threshold", () => {
  const single = evaluateSpainDNV({ ...base, income: 3000 }, MID_2026);
  const family = evaluateSpainDNV({ ...base, income: 3000, savings: 0, partner: true, children: 2 }, MID_2026);
  assert.equal(single.status, "likely");
  assert.equal(family.status, "not_eligible");
});

test("freelancer over 20% Spanish work is not eligible", () => {
  const r = evaluateSpainDNV({ ...base, work: "remote_freelancer", spanishShare: 35 });
  assert.equal(r.status, "not_eligible");
});

test("local employee, retiree: not eligible with a clear reason", () => {
  for (const work of ["local_employee", "retired"]) {
    const r = evaluateSpainDNV({ ...base, work });
    assert.equal(r.status, "not_eligible");
    assert.ok(r.obstacles[0].text.length > 20);
  }
});

test("irregular stay in Spain blocks the route; legal visitor files in Spain", () => {
  assert.equal(evaluateSpainDNV({ ...base, residence: "ES", residenceStatus: "irregular" }).status, "not_eligible");
  assert.equal(evaluateSpainDNV({ ...base, residence: "ES", residenceStatus: "visitor" }).path, "inSpain");
});

test("missing answers produce questions, not a verdict", () => {
  const r = evaluateSpainDNV({ citizenships: ["IN"] });
  assert.equal(r.status, "possible");
  assert.ok(r.missing.length >= 4);
});

test("countries without verified routes are labelled as unverified", () => {
  const a = accessFor("PT", base, evaluateSpainDNV(base));
  assert.equal(a.kind, "unverified");
  assert.ok(a.portal.startsWith("https://"));
});

test("different people get different results", () => {
  const a = analyse(base).countries.slice(0, 5).map((c) => c.code).join();
  const b = analyse({ ...base, languages: ["de"], climate: "cold", priorities: { eu: true } }).countries.slice(0, 5).map((c) => c.code).join();
  assert.notEqual(a, b);
});

test("material facts hash changes only on material change", () => {
  const h = factsHash(base);
  assert.equal(h, factsHash({ ...base, climate: "cold", languages: ["fr"] }));
  assert.notEqual(h, factsHash({ ...base, income: 3999 }));
});

test("plan includes documents, steps and lawyer questions when a route is recommended", () => {
  const a = analyse({ ...base, partner: true, income: 5000 });
  assert.ok(a.plan.documents.some((d) => d.id === "family-link"));
  assert.ok(a.plan.steps.length >= 8);
  assert.ok(a.plan.questions.length >= 4);
});
