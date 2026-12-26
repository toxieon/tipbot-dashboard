const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

test("terms, legal text and the Black Book item never open a new tab", () => {
  for (const f of ["assets/terms-gate.js", "assets/legal-md.js", "assets/open-blackbook.js"]) assert.doesNotMatch(read(f), /_blank|window\.open/, f);
});
test("a server error is not shown as being signed out", () => {
  const RP = require("../assets/req-pool.js");
  for (const status of [500, 502, 503, 504]) assert.equal(RP.unreachableText({ status, attempt: 3, maxAttempts: 3 }), "Couldn't reach the bot");
  for (const status of [401, 403, 404]) assert.equal(RP.unreachableText({ status, attempt: 3, maxAttempts: 3 }), "");
});
test("home shares the next-races answer; no bottom bar on sign-in", () => {
  assert.match(read("index.html"), /sharedGet\("\/api\/racing\/next\?limit=6",60000/);
  assert.match(read("assets/theme-apex.css"), /body:has\(#login:not\(\[hidden\]\)\) \.apex-tabs\{display:none!important\}/);
});

test("a partial win is a settled result", () => {
  const src = read("index.html");
  const fn = src.slice(src.indexOf("function tipOutcome("), src.indexOf("function tipIsSettled("));
  const tipOutcome = new Function(fn + ";return tipOutcome;")();
  assert.deepEqual(tipOutcome({ status: "Settled", result: "Partial Win" }), { settled: true, result: "Partial Win" });
  assert.deepEqual(tipOutcome({ status: "Settled", result: "" }), { settled: false, result: "Pending" });
  assert.match(src, /'partial win':\['Partial win'/);
});
