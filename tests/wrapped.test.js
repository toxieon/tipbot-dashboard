// TipBot Wrapped beta card: hidden unless status.allowed is true.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(root, "assets/wrapped.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const apex = fs.readFileSync(path.join(root, "assets/theme-apex.css"), "utf8");

const ctx = { window: {}, console, module: { exports: {} }, URL, setTimeout, clearTimeout };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(src, ctx);
const W = ctx.TBWrapped;

test("wrapped helpers stay free of private terms and hardcoded ids", () => {
  assert.doesNotMatch(src, /forward|mirror|master|consensus|OWNER_DISCORD|\/api\/ops/i);
  assert.doesNotMatch(src, /console\.(?:log|debug|info|warn|error|trace)\s*\(/);
  assert.doesNotMatch(src, /\b\d{17,20}\b/);
  assert.equal(typeof W.refresh, "function");
  assert.equal(W.POLL_MS >= 5000 && W.POLL_MS <= 8000, true);
});

test("status stays hidden unless allowed is true", () => {
  assert.equal(W.statusHidden(403, { allowed: true }), true);
  assert.equal(W.statusHidden(404, { allowed: true }), true);
  assert.equal(W.statusHidden(200, { allowed: false, sports: ["AFL"] }), true);
  assert.equal(W.statusHidden(200, { ok: true }), true);
  assert.equal(W.statusHidden(200, { allowed: true, sports: ["AFL"] }), false);
});

test("status and render carry guild context, period, sport and mode", () => {
  assert.equal(W.statusPath(""), "/api/wrapped/status");
  assert.equal(W.statusPath("42"), "/api/wrapped/status?guild_id=42");
  assert.deepEqual(JSON.parse(JSON.stringify(W.renderPayload({ period: "90d", sport: "AFL", mode: "sports", guildId: "42" }))), {
    period: "90d",
    sport: "AFL",
    mode: "sports",
    guild_id: "42",
  });
  assert.equal(W.renderPayload({ period: "ytd", sport: "", mode: "auto" }).sport, null);
  assert.equal(W.jobPath("job 1"), "/api/wrapped/jobs/job%201");
  assert.equal(W.downloadPath("abc"), "/api/wrapped/jobs/abc/download");
});

test("racing channels and mixed sports pick the right mode and title", () => {
  const racing = { allowed: true, racing_channel: true, sports: ["Racing"] };
  assert.equal(W.racingAvailable(racing), true);
  assert.equal(W.sportsAvailable(racing), false);
  assert.equal(W.defaultMode(racing), "racing");
  assert.equal(W.titleFor(racing, "racing"), "Racing Wrapped (Beta)");

  const mixed = { allowed: true, has_racing: true, has_sports: true, sports: ["AFL", "Racing"], modes: ["auto", "sports", "racing"] };
  assert.equal(W.racingAvailable(mixed), true);
  assert.equal(W.sportsAvailable(mixed), true);
  assert.equal(W.defaultMode(mixed), "auto");
  assert.equal(W.resolvedMode(mixed, "auto", ""), "auto");
  assert.equal(W.resolvedMode(mixed, "racing", ""), "racing");
  assert.equal(W.titleFor(mixed, "sports"), "TipBot Wrapped (Beta)");
  assert.equal(W.titleFor(mixed, "racing"), "Racing Wrapped (Beta)");
});

test("resolvedMode clamps a prior racing or sports choice to the new server", () => {
  const sportsOnly = { allowed: true, has_sports: true, sports: ["AFL"] };
  const racingOnly = { allowed: true, racing_channel: true, sports: ["Racing"] };
  assert.equal(W.clampMode(sportsOnly, "racing"), "sports");
  assert.equal(W.resolvedMode(sportsOnly, "racing", ""), "sports");
  assert.equal(W.resolvedMode(sportsOnly, "racing", "Racing"), "sports");
  assert.equal(W.clampMode(racingOnly, "sports"), "racing");
  assert.equal(W.resolvedMode(racingOnly, "sports", "AFL"), "racing");
});

test("job helpers and too-few-tips errors", () => {
  assert.equal(W.jobIdOf({ job_id: "j1" }), "j1");
  assert.equal(W.jobDone("completed"), true);
  assert.equal(W.jobFailed("failed"), true);
  assert.match(W.errorFrom(400, { error: "too few settled tips" }, "x"), /too few settled tips/);
  assert.match(W.errorFrom(422, { code: "too_few_tips" }, "x"), /Not enough settled tips/);
  assert.equal(
    W.errorFrom(400, { error: "too_few_tips", code: "too_few_tips", message: "Need at least 5 settled tips in this window." }, "x"),
    "Need at least 5 settled tips in this window."
  );
  assert.equal(
    W.errorFrom(409, { error: "render_in_progress", message: "A recap is already rendering." }, "Couldn't generate the recap video."),
    "A recap is already rendering."
  );
  assert.equal(W.errorFrom(400, { error: "invalid period" }, "Couldn't generate the recap video."), "invalid period");
  assert.equal(W.errorFrom(400, {}, "Couldn't generate the recap video."), "Couldn't generate the recap video.");
  assert.equal(W.errorFrom(422, {}, "Couldn't download the recap video."), "Couldn't download the recap video.");
  assert.doesNotMatch(W.errorFrom(400, { error: "invalid sport" }, "Couldn't download the recap video."), /settled tips/);
});

test("filter and server changes reset a finished Wrapped job", () => {
  assert.match(src, /btn\.onclick = function \(\) \{\s*period = btn\.getAttribute\("data-wr-period"\) \|\| "30d";\s*clearJob\(\);/);
  assert.match(src, /sportSel\.onchange = function \(\) \{\s*sport = sportSel\.value \|\| "";\s*clearJob\(\);/);
  assert.match(src, /guildSel\.onchange = function \(\) \{\s*guildId = guildSel\.value \|\| "";\s*clearJob\(\);/);
  assert.match(src, /refresh\(\{ resetMode: true \}\)/);
  assert.match(src, /mode = switched \? defaultMode\(body\)/);
});

test("Home wires the beta card and Apex styles it", () => {
  assert.match(html, /<script src="\.\/assets\/wrapped\.js\?v=__TD_VERSION__"><\/script>/);
  assert.match(html, /if\(window\.TBWrapped\) TBWrapped\.mountHome\(ov\);/);
  assert.match(html, /if\(window\.TBWrapped\) TBWrapped\.refresh\(\);/);
  assert.match(html, /guild_id/);
  assert.match(html, /function bindWrapped\(\)/);
  assert.match(html, /TBWrapped\.hide\(\)/);
  assert.match(apex, /html\[data-theme="apex"\] \.home-wrapped/);
});
