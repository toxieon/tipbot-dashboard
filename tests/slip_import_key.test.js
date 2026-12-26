const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

test("a tip from an imported slip sends the import id in its key", () => {
  const src = read("assets/builder.js");
  const at = src.indexOf("const importId=");
  assert.ok(at > 0);
  const body = src.slice(at, src.indexOf("const tipFields", at));
  const key = (diag) => new Function("BUILD", "newClientRequestId", body + ";return clientRequestId;")({ _slipDiag: diag }, () => "rnd");
  assert.equal(key({ importId: "mfx-ab12" }), "slipimport:mfx-ab12:rnd");
  for (const d of [null, {}, { importId: "" }, { importId: "a:b" }, { importId: "x".repeat(65) }]) assert.equal(key(d), "rnd");
  assert.match(read("assets/slip-ocr-ui.js"), /_slipDiag = \{ importId: SLIP\.importId/);
});

test("adding a tip to the batch forgets its slip, so the next tip can't claim it", () => {
  assert.doesNotMatch(read("assets/builder.js"), /BUILD\.legs=\[\]; BUILD\.image=null;\n/);
});
