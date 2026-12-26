import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, evaluateSpainDNV, factsHash, accessFor } from "../assets/js/engine.js";
import { incomeThresholds } from "../assets/js/data/route-es-dnv.js";

const base = {
  age: 34, citizenships: ["US"], residence: "US", residenceStatus: "citizen",
  work: "remote_employee", employerLocation: "abroad", relationshipMonths: 14, companyAge: "yes",
  qualification: "degree", income: 4000, savings: 10000, partner: false, children: 0, parents: 0,
  criminal: "none", languages: ["en"], climate: "warm", priorities: { safety: true, cost: true },
};

test("income thresholds follow 200% / +75% / +25% of SMI 2026 (1,221 €)", () => {
  assert.equal(incomeThresholds(0).monthly14, 2442);
  assert.equal(incomeThresholds(1).monthly14, 3358); // 2.75 × 1221
  assert.equal(incomeThresholds(3).monthly14, 3968); // 3.25 × 1221 = 3968.25
  assert.equal(incomeThresholds(0).monthly12, 2849);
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
  const r = evaluateSpainDNV({ ...base, income: 1800, savings: 0 });
  assert.equal(r.status, "not_eligible");
  assert.ok(r.obstacles.some((o) => o.id === "income"));
});

test("income between 14- and 12-payment figures needs confirmation", () => {
  const r = evaluateSpainDNV({ ...base, income: 2600 });
  assert.equal(r.status, "possible");
});

test("family raises the threshold", () => {
  const single = evaluateSpainDNV({ ...base, income: 3000 });
  const family = evaluateSpainDNV({ ...base, income: 3000, partner: true, children: 2 });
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
