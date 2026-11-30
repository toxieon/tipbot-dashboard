const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const apex = fs.readFileSync(path.join(root, "assets", "theme-apex.js"), "utf8");

test("my_stats is read from /api/servers, kept across lite, cached, and cleared when a full answer lacks it", () => {
  assert.match(html, /function normMyStats\(m\)\{/);
  assert.match(html, /function keepMyStats\(data, prev\)\{/);
  assert.match(html, /STATE\.myStats=normMyStats\(data\.my_stats\);/);
  assert.match(html, /my_stats:normMyStats\(data\.my_stats\),/);
  assert.match(html, /keepMyStats\(full, STATE\.myStats\);/);
});

test("Home hero source is the user's own figure, never in view-as", () => {
  assert.match(html, /function paintMyHeroSource\(ov\)\{/);
  assert.match(html, /const m=STATE\.viewAs\?null:STATE\.myStats;/);
  assert.match(html, /paintMyHeroSource\(ov\);/);
});

test("Apex hero prefers data-my-profit over the server-card sum", () => {
  assert.match(apex, /var mine = ov\.dataset \? ov\.dataset\.myProfit : null;/);
  assert.match(apex, /if \(hasMine && sum === 0\) text = "\+0\.0u";/);
});
