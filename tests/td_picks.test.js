// node --test tests/   NFL TD picks tab: stats, grid, menu wiring and the locked-feature rules.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const T = require("../assets/td-picks.js");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const src = fs.readFileSync(path.join(root, "assets", "td-picks.js"), "utf8");

const logo = (ab) => ({ ab, logo: "https://a.espncdn.com/i/teamlogos/nfl/500/" + ab.toLowerCase() + ".png" });
const payload = {
  games: [
    { id: "1", day: "2026-11-22", week: 11, away: logo("ARI"), home: logo("KC"), picks: [
      { id: "a", n: "Back One", p: "RB", t: "KC", td: 1, base: 0.2 }, { id: "b", n: "Wide One", p: "WR", t: "ARI", td: 0, base: 0.3 }] },
    { id: "2", day: "2026-11-22", week: 11, away: logo("BUF"), home: logo("MIA"), picks: [] },
    { id: "3", day: "2026-11-29", week: 12, away: logo("DAL"), home: logo("NYG"), picks: [{ id: "c", n: "Back Two", p: "RB", t: "DAL", td: 0, base: 0.25 }] },
    { id: "4", day: "2026-12-06", week: 13, away: logo("GB"), home: logo("CHI"), picks: [{ id: "d", n: "Tight One", p: "TE", t: "GB", td: null }] },
  ],
};

test("the feature shows only when /api/me lists it for this person", () => {
  assert.equal(T.hasFeature({ user_features: ["td_picks"] }), true);
  assert.equal(T.hasFeature({ user_features: [] }), false);
  assert.equal(T.hasFeature({}), false);
  assert.equal(T.hasFeature(null), false);
  assert.equal(T.hasFeature({ user_features: "td_picks" }), false);
});

test("hits, misses, pending and net", () => {
  const g = T.adapt(payload);
  const t = T.totals(g);
  assert.deepEqual([t.hits, t.misses, t.pending, t.net], [1, 2, 1, -1]);
  assert.equal(t.strike_pct, 33.3);
  assert.equal(t.games_seen, 4);
  assert.equal(t.games_picked, 3);
  assert.equal(t.expected_hits, 0.75);
  assert.equal(t.edge_hits, 0.25);
  assert.equal(T.outcome({ td: 2 }), "hit");
  assert.equal(T.outcome({ td: null }), "pending");
});

test("days sort, tone follows hits minus misses, positions group", () => {
  const g = T.adapt(payload);
  const days = T.byDay(g);
  assert.deepEqual(days.map((d) => d.date), ["2026-11-22", "2026-11-29", "2026-12-06"]);
  assert.deepEqual(days.map(T.tone), ["even", "loss", "pending"]);
  const pos = T.byPosition(g);
  assert.deepEqual(pos.map((p) => p.pos), ["RB", "WR", "TE"]);
  assert.equal(pos[0].picks, 2);
});

test("month grid starts on Monday and pads to whole weeks", () => {
  const cells = T.monthGrid(2026, 10, T.byDay(T.adapt(payload)));
  assert.equal(cells.length % 7, 0);
  assert.equal(cells.filter(Boolean).length, 30);
  assert.equal(cells.find((c) => c && c.date === "2026-11-22").day.hits, 1);
  assert.equal(cells.findIndex((c) => c && c.n === 1), 6); // 1 Nov 2026 is a Sunday
});

test("bad rows are dropped and only ESPN images are drawn", () => {
  assert.equal(T.adapt({ games: [null, { id: "x", day: "nope" }, { day: "2026-11-22" }] }).length, 0);
  assert.equal(T.adapt(null).length, 0);
  assert.equal(T.safeImg("https://a.espncdn.com/i/x.png"), "https://a.espncdn.com/i/x.png");
  assert.equal(T.safeImg("https://evil.example/x.png"), "");
  assert.equal(T.safeImg("javascript:alert(1)"), "");
  const evil = { games: [{ id: "1", day: "2026-11-22", away: { ab: "<img onerror=x>", logo: "https://evil.example/a.png" }, home: {},
    picks: [{ id: "1", n: "<script>alert(1)</script>", p: "RB", td: 1 }] }] };
  const out = T.renderBody(T.adapt(evil), { month: null, day: "2026-11-22" });
  assert.ok(!/<script>|<img onerror|evil\.example/.test(out));
});

test("the page wires the row, route and lock to the server list", () => {
  assert.match(html, /id="dd-tdpicks"[^>]*hidden/);
  assert.match(html, /<div id="tdpicks" hidden><\/div>/);
  assert.match(html, /"marketplace","tdpicks","stats"/);
  assert.match(html, /m\[0\]==="nfl-td-picks"/);
  assert.match(html, /noteUserFeatures\(me\)/);
  assert.match(html, /STATE\.userFeatures=\[\];STATE\.ufLoaded=false/);
  assert.match(html, /TD\.load\("td-picks"\)/);
  assert.ok(!/__TD_VERSION__/.test(src));
});

test("the script keeps to the rules: no new tabs, no storage, no names", () => {
  assert.ok(!/window\.open|target=["']_blank|localStorage|sessionStorage|indexedDB/.test(src));
  assert.ok(!/caine|toxieon|brandon/i.test(src));
  assert.match(src, /\/api\/me\/td-picks/);
});

test("a 404 from the server withdraws the row instead of showing an error", async () => {
  const el = { ownerDocument: { getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} } }, innerHTML: "", querySelector: () => null };
  let gone = false;
  const ok = await T.mount(el, { call: async () => ({ status: 404, ok: false }), onUnavailable: () => { gone = true; } });
  assert.equal(ok, false);
  assert.equal(gone, true);
});
