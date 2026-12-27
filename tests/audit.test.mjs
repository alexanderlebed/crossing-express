// Regression tests: one per finding of the three audits of 27 Dec 2026 (numbers from the combined summary).
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, evaluateSpainDNV, normalizeProfile, checkInt, factsHash, documentsFor, ROUTES, RULES_VERSION } from "../assets/js/engine.js";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
};
const S = await import("../assets/js/store.js");

const D = "2027-03-01";
const base = {
  age: 34, citizenships: ["US"], residence: "US", residenceStatus: "citizen",
  work: "remote_employee", employerLocation: "abroad", relationshipMonths: 14, companyAge: "yes",
  qualification: "degree", income: 4000, savings: 0, partner: false, children: 0, parents: 0, criminal: "none",
  remoteOnly: "yes", remoteAllowed: "yes", insurance: "private", socialSecurity: "employer",
};
const status = (p, id) => evaluateSpainDNV(p, D).checks.find((c) => c.id === id)?.status;

test("5: without remote-only, employer permission, insurance and Social Security the result is at most 'possible'", () => {
  assert.equal(evaluateSpainDNV(base, D).status, "likely");
  for (const k of ["remoteOnly", "remoteAllowed", "insurance", "socialSecurity"]) {
    const p = { ...base, [k]: null };
    assert.notEqual(evaluateSpainDNV(p, D).status, "likely", k);
  }
  assert.equal(status({ ...base, remoteAllowed: "no" }, "remote-permission"), "not_met");
  assert.equal(status({ ...base, insurance: "none" }, "insurance"), "unknown");
  assert.equal(status({ ...base, socialSecurity: "none" }, "social-security"), "not_met");
});

test("12: filing place — no legal status in the country of residence blocks the consulate", () => {
  const p = { ...base, citizenships: ["CA"], residence: "JP", residenceStatus: "irregular" };
  assert.equal(status(p, "filing-place"), "not_met");
  assert.equal(evaluateSpainDNV(p, D).status, "not_eligible");
  assert.equal(status({ ...p, residenceStatus: "visitor" }, "filing-place"), "unknown");
  assert.equal(status({ ...p, residenceStatus: "temporary", permitType: "work" }, "filing-place"), "met");
});

test("16, 17: consulate and UGE documents and fees are separate", () => {
  const ids = (path) => documentsFor(base, path).map((d) => d.id);
  assert.ok(ids("consulate").includes("form-visa") && !ids("consulate").includes("form-uge") && !ids("consulate").includes("fee-uge"));
  assert.ok(ids("inSpain").includes("form-uge") && !ids("inSpain").includes("form-visa"));
});

test("13: a permanent resident of Spain is not offered this permit", () => {
  const r = evaluateSpainDNV({ ...base, residence: "ES", residenceStatus: "permanent" }, D);
  assert.equal(r.status, "not_applicable");
});

test("14, 15: a criminal record is not an automatic refusal; it goes to a lawyer", () => {
  const r = evaluateSpainDNV({ ...base, criminal: "yes" }, D);
  assert.equal(status({ ...base, criminal: "yes" }, "criminal"), "unknown");
  assert.notEqual(r.status, "not_eligible");
  assert.ok(r.missing.some((m) => m.id === "criminal"));
});

test("Spain stays in the country list for people who live in Spain; no 'Spain and Spain' question", () => {
  const p = { ...base, residence: "ES", residenceStatus: "visitor", socialSecurity: "certificate" };
  const a = analyse(p, D);
  assert.ok(a.countries.some((c) => c.code === "ES"));
  assert.ok(!(a.plan?.questions || []).some((q) => /Spain and Spain/.test(q)));
});

test("11, CX-04: impossible inputs are rejected or cleaned", () => {
  assert.ok(checkInt("age", -1).error);
  assert.ok(checkInt("age", 150).error);
  assert.ok(checkInt("children", 1.5).error);
  assert.ok(checkInt("parents", -1).error);
  assert.equal(checkInt("income", "4000").value, 4000);
  const n = normalizeProfile({ ...base, age: -1, children: 1.5, parents: -1, citizenships: ["XX", "us", "<b>"], work: "hacker", partner: "yes" });
  assert.equal(n.age, null);
  assert.equal(n.children, 0);
  assert.equal(n.parents, 0);
  assert.deepEqual(n.citizenships, ["US"]);
  assert.equal(n.work, null);
  assert.equal(n.partner, false);
});

test("3, 4: a forged or broken case file cannot inject HTML, fake an approval or break pages", () => {
  store.clear();
  const forged = {
    schema: "crossing-case/1.0", id: "CX-FORGED0001", version: '1"><form>login</form>',
    profile: { ...base, age: 150 }, facts_hash: "deadbeef",
    review: { status: "approved_by_lawyer", approved: { version: 1, reviewer: "María López, abogada", statement: "OK", at: "2027-01-01" }, clarifications: "x" },
    progress: { docs: { "<img>": true } },
  };
  const { case: c } = S.importCase(forged);
  assert.equal(typeof c.version, "number");
  assert.equal(c.profile.age, null);
  assert.equal(c.review.status, "none");
  assert.equal(c.review.approved, null); // approvals from a file are never accepted
  assert.deepEqual(c.review.decisions, {});
  assert.equal(c.factsHash, factsHash(c.profile));
  assert.equal(S.reviewState(c), "none");
  // A damaged entry in storage does not break the list.
  localStorage.setItem("crossing.cases.v1", JSON.stringify({ "CX-BAD": 42, [c.id]: c }));
  assert.equal(S.listCases().length, 1);
  assert.throws(() => S.importCase({ hello: "world" }));
});

test("2, 6: an approval is always demo, and open blockers prevent it", () => {
  store.clear();
  const c = S.upsertFromProfile({ ...base, remoteAllowed: "no" });
  const r = evaluateSpainDNV(c.profile, D);
  const blockers = S.approvalBlockers(c, r.checks);
  assert.ok(blockers.length > 0);
  // A reviewer can mark a requirement as met; the decision is tied to the facts hash.
  c.review.decisions = { "remote-permission": { status: "met", note: "Letter seen", factsHash: c.factsHash, rules: RULES_VERSION, at: "2027-01-02" } };
  const saved = S.saveCase(c);
  const eff = S.effectiveChecks(saved, r.checks);
  assert.equal(eff.find((x) => x.id === "remote-permission").status, "met");
  // Changing a material fact invalidates the decision.
  const changed = S.upsertFromProfile({ ...saved.profile, income: 3000 }, saved.id);
  assert.equal(S.effectiveChecks(changed, evaluateSpainDNV(changed.profile, D).checks).find((x) => x.id === "remote-permission").status, "not_met");
  // An approval made under older rules no longer counts.
  changed.review.approved = { version: changed.version, factsHash: changed.factsHash, rules: "0.9.0+2026-01-01", at: "2027-01-03", statement: "ok" };
  assert.equal(S.reviewState(S.saveCase(changed)), "needs_rereview");
  const [, label] = S.reviewLabel("approved");
  assert.match(label, /demo/i);
});

test("versioned rules: routes come from a registry with a verification date", () => {
  assert.ok(ROUTES.length >= 1);
  for (const r of ROUTES) { assert.ok(r.id && r.country && r.verified && typeof r.evaluate === "function"); }
});

test("client facts have three states, and a change sends a fact back to 'declared'", () => {
  store.clear();
  const c = S.upsertFromProfile({ ...base });
  assert.equal(S.factState(c, "income"), "declared");
  c.review.evidence = { income: { state: "documented", value: S.factSnapshot(c, "income"), by: "x", at: "2027-01-01" } };
  const saved = S.saveCase(c);
  assert.equal(S.factState(saved, "income"), "documented");
  const changed = S.upsertFromProfile({ ...saved.profile, income: 5000 }, saved.id);
  assert.equal(S.factState(changed, "income"), "declared");
  const imp = S.importCase({ ...saved, id: "CX-IMPORTED01" }).case;
  assert.equal(S.factState(imp, "income"), "declared");
});

test("every requirement has a rule status; none claims lawyer review without a name, bar and date", async () => {
  const DNV = await import("../assets/js/data/route-es-dnv.js");
  for (const r of DNV.ROUTE.requirements) assert.ok(DNV.validRule(DNV.ruleFor(r.id)), r.id);
  for (const [k, r] of Object.entries(DNV.RULES)) {
    assert.ok(DNV.validRule(r), k);
    for (const s of r.sources) assert.ok(DNV.SOURCES[s], `${k}: unknown source ${s}`);
  }
  assert.equal(DNV.validRule({ status: "lawyer_reviewed", lawyer: { name: "X" } }), false);
  assert.ok(Object.values(DNV.RULES).every((r) => r.status !== "lawyer_reviewed")); // no lawyer is connected yet
});
