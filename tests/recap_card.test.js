// Recap card: same layout as the Discord post, safe names, one lazy request.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const T = require("../assets/recap-card.js");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const src = fs.readFileSync(path.join(root, "assets/recap-card.js"), "utf8");
const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

const tier = (marks, wins, units) => ({ marks, wins, bets: marks.length, graded: marks.length, units });
const daily = {
  ok: true, kind: "daily", label: "Sat 26 Dec", prev: "2026-12-25", next: null, live: true,
  summary: {
    bets: 8, wins: 3, strike_rate: 37.5, net_units: 2.6, roi: 32.5, pushes: 0, voids: 0, marks: "LWLLLWLW",
    tiers: { free: tier("LWLL", 1, -0.2), extra: tier("LWLW", 2, 2.8), premium: tier("LWLLLWLW", 3, 2.6) },
    best: { name: "<img src=x>", odds: 4, units: 3 }, tipsters: [{ username: "A", units: 1 }],
    month: { label: "December", units: -4.5, bets: 61 },
  },
};

test("daily card shows the total, both tiers, the best hit and the month", () => {
  const h = T.bodyHtml(daily), t = text(h);
  assert.match(t, /\+2\.60 U/);
  assert.match(t, /8 bets · 3 winners · 37\.5% strike/);
  assert.match(t, /Free −0\.20 U 1\/4/);
  assert.match(t, /Premium \+2\.60 U 3\/8/);
  assert.match(t, /December so far 61 bets −4\.50 U/);
  assert.equal((h.match(/class="rc-win"/g) || []).length, 3);
  assert.equal((h.match(/class="rc-loss"/g) || []).length, 5);
  assert.doesNotMatch(h, /<img/);
  assert.doesNotMatch(t, /Top tipsters/);
});

test("weekly card lists each day and an empty day is a dash", () => {
  const s = Object.assign({}, daily.summary, { tiers: null, pushes: 1, prev: { graded: 9, net_units: 1.5 },
    days: [{ day: "Mon", graded: 0 }, Object.assign({ day: "Tue" }, tier("WL", 1, 0.5))] });
  const t = text(T.bodyHtml({ ok: true, kind: "weekly", summary: s }));
  assert.match(t, /1 void\/push · \+32\.5% ROI/);
  assert.match(t, /Mon – Tue \+0\.50/);
  assert.match(t, /Week before 9 tips \+1\.50 U/);
  assert.doesNotMatch(t, /Premium/);
});

test("empty periods and arrows", () => {
  assert.match(T.bodyHtml({ live: true, summary: null }), /Nothing settled yet/);
  assert.match(T.bodyHtml({ live: false, summary: null }), /No tips were settled/);
  assert.match(T.barHtml("daily", daily), /data-rc-go="next"[^>]* disabled/);
  assert.doesNotMatch(T.barHtml("daily", daily), /data-rc-go="prev"[^>]* disabled/);
});

test("page loads the script, and only fetches when the section opens", () => {
  assert.match(html, /assets\/recap-card\.js\?v=/);
  assert.match(html, /TDSec\.onFirstOpen\(\$\("recap-panel"\)/);
  assert.doesNotMatch(src, /forward|mirror|master|consensus|OWNER_DISCORD|\/api\/ops|target="_blank"|setInterval/i);
});
