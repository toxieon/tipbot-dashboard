"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const page = fs.readFileSync(path.join(__dirname, "..", "live/index.html"), "utf8");

function slowReader() {
  const from = page.indexOf("  var SLOW_MS");
  const to = page.indexOf("  async function refresh(force)");
  assert.ok(from > 0 && to > from);
  const calls = [];
  const clock = {now: 1000};
  const state = {body: {ok: 1}, token: "a"};
  const getSlow = new Function("getJson", "Date", "token", page.slice(from, to) + "; return getSlow;")(
    (p) => { calls.push(p); return Promise.resolve(state.body); }, {now: () => clock.now}, () => state.token);
  return {getSlow, calls, clock, state};
}

test("server list and server page are reused for five minutes", async () => {
  const {getSlow, calls, clock} = slowReader();
  await getSlow("/a"); await getSlow("/a"); await getSlow("/b");
  assert.deepEqual(calls, ["/a", "/b"]);
  clock.now += 5 * 60 * 1000;
  await getSlow("/a");
  assert.equal(calls.length, 3);
});

test("Refresh always fetches, and a failed read is not kept", async () => {
  const {getSlow, calls, state} = slowReader();
  await getSlow("/a"); await getSlow("/a", true);
  assert.equal(calls.length, 2);
  state.body = null;
  assert.equal(await getSlow("/c"), null);
  await getSlow("/c");
  assert.equal(calls.length, 4);
});

test("another sign-in never sees the last one's servers", async () => {
  const {getSlow, calls, state} = slowReader();
  await getSlow("/a");
  state.token = "b";
  await getSlow("/a");
  assert.equal(calls.length, 2);
});

test("live tips and prop counts still refresh on every poll", () => {
  assert.match(page, /getJson\(paths\.liveTips\)/);
  assert.match(page, /getJson\(paths\.propCounts\)/);
  assert.match(page, /refresh\(true\)/);
  assert.match(page, /refresh\(\)\.then\(arm, arm\)/);
});

test("wet shortlist does not refresh a hidden tab", async () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "assets/wet-shortlist.js"), "utf8");
  let tick = null;
  const doc = {hidden: true, getElementById: () => ({}), createElement: () => ({}), head: {appendChild() {}}};
  const win = {document: doc, setInterval: (fn) => { tick = fn; return 1; }, clearInterval() {}, scrollTo() {}};
  new Function("window", "module", src)(win, undefined);
  let calls = 0;
  const app = {innerHTML: "", querySelector: () => null};
  const box = {innerHTML: "", hidden: false, isConnected: true, querySelector: () => app};
  await win.TBWetShortlist.mount(box, {call: async () => { calls++; return {status: 200, ok: true, json: async () => ({races: []})}; }});
  assert.equal(calls, 1);
  await tick();
  assert.equal(calls, 1);
  doc.hidden = false;
  await tick();
  assert.equal(calls, 2);
});

test("the Live page queue runs its reads through the real request pool", async () => {
  const line = page.match(/var queue = ([^\n]+);\n/);
  assert.ok(line);
  const ReqPool = require("../assets/req-pool.js");
  const make = new Function("window", "ReqPool", "return " + line[1] + ";");
  assert.equal(await make({ReqPool}, ReqPool).run("/api/servers?lite=1", () => Promise.resolve(7)), 7);
  assert.equal(await make({}, undefined).run("/api/servers?lite=1", () => 8), 8);
});
