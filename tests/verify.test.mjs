import test from "node:test";
import assert from "node:assert/strict";
import { normalizeForMatch, quoteAppears, buildResult, clauseTitle } from "../lib/verify.js";
import { validate, analyzeContract, UserFacingError } from "../lib/analyze.js";

const CONTRACT = `Section 4. Non-Competition. During the Term, the Employee shall not, directly or indirectly,
engage in any business that competes with the Company’s “Core Business” within the United States.`;

test("normalize handles curly quotes, spacing and case", () => {
  assert.equal(normalizeForMatch("The  Company’s\n“Core”"), `the company's "core"`);
});

test("quote check passes exact quotes across line breaks and curly quotes", () => {
  assert.ok(quoteAppears(`the Employee shall not, directly or indirectly, engage in any business`, CONTRACT));
  assert.ok(quoteAppears(`competes with the Company's "Core Business"`, CONTRACT));
});

test("quote check fails shortened or invented quotes", () => {
  assert.equal(quoteAppears("the Employee shall not … engage in any business", CONTRACT), false);
  assert.equal(quoteAppears("", CONTRACT), false);
  assert.equal(quoteAppears(null, CONTRACT), false);
});

test("buildResult splits found and missing clauses and counts verified quotes", () => {
  const r = buildResult({
    document_type: "employment_agreement",
    parties: ["Acme Inc.", "Jane Doe"],
    summary: "An employment agreement.",
    clauses: [
      { clause_type: "non_compete", found: true, exact_quote: "engage in any business that competes", section: "Section 4", plain_english: "You can't work for a competitor." },
      { clause_type: "severance", found: "true", exact_quote: "made up words", section: null, plain_english: "x" },
      { clause_type: "garden_leave", found: false, exact_quote: null },
      "junk",
    ],
  }, CONTRACT);
  assert.equal(r.document_type, "Employment agreement");
  assert.equal(r.clauses.length, 2);
  assert.equal(r.verified_count, 1);
  assert.deepEqual(r.missing, ["Garden leave"]);
  assert.equal(r.clauses[0].verified, true);
  assert.equal(r.clauses[1].verified, false);
});

test("NDA direction labels and model error passthrough", () => {
  const r = buildResult({ document_type: "nda", direction: "one_way", clauses: [] }, CONTRACT);
  assert.equal(r.is_nda, true);
  assert.equal(r.direction, "One-way");
  assert.equal(buildResult({ error: "Please upload the full text." }, "").error, "Please upload the full text.");
  assert.equal(clauseTitle("weird_new_clause"), "Weird new clause");
});

test("validate enforces length rules and catches scanned PDFs", () => {
  assert.throws(() => validate("short"), UserFacingError);
  assert.throws(() => validate("x".repeat(300_001)), UserFacingError);
  assert.throws(() => validate("   ", { fromPdf: true }), /scanned/);
  assert.equal(validate("a".repeat(1200)).length, 1200);
});

test("analyzeContract retries when busy, then uses the backup model", async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (calls.length <= 4) return new Response("high demand", { status: 503 });
    const text = JSON.stringify({ document_type: "nda", direction: "mutual", clauses: [] });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
  };
  const r = await analyzeContract("a".repeat(1200), { apiKey: "k", fetchImpl, wait: async () => {} });
  assert.equal(calls.length, 5);
  assert.match(calls[4], /lite/);
  assert.equal(r.direction, "Mutual");
});

test("analyzeContract gives a friendly busy message after everything fails", async () => {
  const fetchImpl = async () => new Response("overloaded", { status: 503 });
  await assert.rejects(analyzeContract("a".repeat(1200), { apiKey: "k", fetchImpl, wait: async () => {} }), /busy/);
});

test("asks for low thinking, and retries without it if the model rejects that", async () => {
  const bodies = [];
  const fetchImpl = async (url, opts) => {
    const b = JSON.parse(opts.body); bodies.push(b);
    if (b.generationConfig.thinkingConfig) return new Response('{"error":{"message":"thinking_level is not supported"}}', { status: 400 });
    const text = JSON.stringify({ document_type: "nda", clauses: [] });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
  };
  const r = await analyzeContract("a".repeat(1200), { apiKey: "k", fetchImpl, wait: async () => {} });
  assert.equal(bodies[0].generationConfig.thinkingConfig.thinkingLevel, "low");
  assert.equal(bodies[1].generationConfig.thinkingConfig, undefined);
  assert.equal(r.is_nda, true);
});
