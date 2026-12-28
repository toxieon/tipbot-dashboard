// Historical Paste tip sheet (log_only) — parsing, UI wiring, API payload.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const plain = (v) => JSON.parse(JSON.stringify(v));

function adminCtx(dom) {
  const els = Object.create(null);
  const ctx = {
    TD: { loaded: {} },
    console,
    document: {
      createElement() {
        const node = { className: "", classList: { add() {} }, innerHTML: "", hidden: false, addEventListener() {} };
        node.appendChild = () => node;
        node.insertBefore = () => {};
        node.querySelectorAll = () => [];
        return node;
      },
    },
    $: (id) => els[id] || null,
    esc: (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;"),
    api: async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ ok: true, dry_run: true, errors: [], summary: { tips: 1, settled: 1, pending: 0 } }) }),
    SubmitProgress: { open: () => ({ onAttempt() {}, ok() {}, fail() {} }) },
    toast() {},
    loadDetail() {},
    renderLogin() {},
  };
  if (dom) Object.assign(els, dom);
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "assets/admin.js"), "utf8"), ctx, { filename: "admin.js" });
  return ctx;
}

test("historical CSV parses without line, side, or odds", () => {
  const ctx = adminCtx();
  const sheet = "date,sport,kind,game,selection,bet_type,odds,units,result,profit_units,group,note\n"
    + "2024-03-01,Horse racing,SINGLE,Flemington R1,Mugatu,,,1,Won,2.2,,Late mail\n";
  const p = ctx.parseTipSheetHistory(sheet);
  assert.equal(p.ok, true);
  assert.equal(p.hardErrors.length, 0);
  assert.equal(p.tipCount, 1);
  assert.equal(p.settledCount, 1);
  assert.equal(p.pendingCount, 0);
  assert.deepEqual(plain(p.singles[0].selection), "Mugatu");
});

test("blank units in historical CSV is a warning, not a hard error", () => {
  const ctx = adminCtx();
  const sheet = "date,sport,kind,game,selection,bet_type,odds,units,result,profit_units,group,note\n"
    + "2024-03-01,Racing,SINGLE,Flemington R1,Mugatu,win,,,win,2.2,,\n";
  const p = ctx.parseTipSheetHistory(sheet);
  assert.equal(p.ok, true);
  assert.equal(p.hardErrors.length, 0);
  assert.ok((p.warnings || []).some((w) => /units/.test(w.message)));
});

test("live parse still requires prop fields and caps at 20 tips", () => {
  const ctx = adminCtx();
  const bad = ctx.parseTipSheet("kind,game,player,stat,line,side,odds,units\nSINGLE,A,B,Goals,,Over,2,1\n");
  assert.equal(bad.ok, false);
  assert.ok(bad.hardErrors.some((e) => /line/.test(e.message)));
  const rows = ["kind,game,player,stat,line,side,odds,units"];
  for (let i = 0; i < 21; i++) rows.push("SINGLE,A v B,P,Goals,1.5,Over,2,1");
  const many = ctx.parseTipSheet(rows.join("\n"));
  assert.equal(many.ok, false);
  assert.ok(many.hardErrors.some((e) => /max 20/.test(e.message)));
});

test("bindPasteSheetUi wires mode toggle and file input into pastesheetbody", () => {
  const body = {
    dataset: {},
    insertBefore(n) { this.first = n; },
    firstChild: null,
    querySelectorAll() { return []; },
  };
  const ta = { value: "", placeholder: "" };
  const els = { pastesheetbody: body, "paste-sheet-ta": ta };
  const ctx = adminCtx(els);
  ctx.bindPasteSheetUi("1");
  assert.equal(body.dataset.pasteUi, "1");
  assert.ok(body.first);
  assert.match(String(body.first.className), /paste-sheet-chrome/);
});

test("preview sends log_only on dry run in historical mode", async () => {
  const calls = [];
  const headers = [];
  const els = {
    pastesheetbody: { dataset: { pasteUi: "1" } },
    "paste-sheet-ta": { value: "date,sport,kind,game,selection,bet_type,odds,units,result,profit_units,group,note\n2024-01-01,AFL,SINGLE,A v B,Pick,,,1,,,,", placeholder: "" },
    "paste-sheet-mode-history": { checked: true },
    "paste-preview": {},
    "paste-summary": { textContent: "" },
    "paste-sheet-msg": { style: {} },
    "paste-confirm": { disabled: true, style: {}, textContent: "" },
  };
  const ctx = adminCtx(els);
  ctx.api = async (_path, opts) => {
    calls.push(JSON.parse(opts.body));
    headers.push(opts.headers || {});
    return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, dry_run: true, log_only: true, errors: [], summary: { total: 1, settled: 0, pending: 1 } }) };
  };
  await ctx.pasteSheetPreview("99");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].log_only, true);
  assert.equal(calls[0].dry_run, true);
  assert.match(headers[0]["Idempotency-Key"], /^dry-99-/);
  assert.equal(els["paste-confirm"].disabled, false);
});

test("confirm maps array logged response to a numeric count", async () => {
  const progMsgs = [];
  const sheet = "date,sport,kind,game,selection,bet_type,odds,units,result,profit_units,group,note\n2024-01-01,Racing,SINGLE,R1,Horse,win,,1,win,1,,";
  const els = {
    pastesheetbody: { dataset: { pasteUi: "1" } },
    "paste-sheet-ta": { value: sheet, placeholder: "" },
    "paste-sheet-mode-history": { checked: true },
    "paste-preview": {},
    "paste-summary": { textContent: "" },
    "paste-sheet-msg": { style: {} },
    "paste-confirm": { disabled: true, style: {}, textContent: "" },
  };
  const ctx = adminCtx(els);
  let callN = 0;
  ctx.SubmitProgress = { open: () => ({ onAttempt() {}, ok(m) { progMsgs.push(m); }, fail() {} }) };
  ctx.api = async () => {
    callN++;
    if (callN === 1) {
      return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, dry_run: true, log_only: true, errors: [], summary: { total: 1, settled: 1, pending: 0 } }) };
    }
    return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, log_only: true, logged: ["id-a", "id-b", "id-c"] }) };
  };
  await ctx.pasteSheetPreview("77");
  await ctx.pasteSheetConfirm("77");
  assert.equal(progMsgs[0], "Logged 3 tip(s)");
});

test("live preview does not send log_only", async () => {
  const calls = [];
  const els = {
    "paste-sheet-ta": { value: "kind\tgame\tplayer\tstat\tline\tside\todds\tunits\nSINGLE\tA v B\tP\tGoals\t1.5\tOver\t2\t1", placeholder: "" },
    "paste-sheet-mode-history": { checked: false },
    "paste-preview": {},
    "paste-summary": { textContent: "" },
    "paste-sheet-msg": { style: {} },
    "paste-confirm": { disabled: true, style: {} },
  };
  const ctx = adminCtx(els);
  ctx.api = async (_path, opts) => {
    calls.push(JSON.parse(opts.body));
    return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, dry_run: true, errors: [] }) };
  };
  await ctx.pasteSheetPreview("99");
  assert.equal(calls[0].log_only, undefined);
});

test("template fetch uses history query in historical mode", async () => {
  const paths = [];
  const els = {
    pastesheetbody: { dataset: {}, insertBefore() {}, firstChild: null, querySelectorAll: () => [] },
    "paste-sheet-mode-history": { checked: true },
    "paste-sheet-msg": { style: {} },
  };
  const ctx = adminCtx(els);
  ctx.api = async (path) => {
    paths.push(path);
    return { ok: true, status: 200, text: async () => "date,sport\n" };
  };
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => "blob:test";
  URL.revokeObjectURL = () => {};
  ctx.document = { body: { appendChild() {}, removeChild() {} }, createElement: () => ({ href: "", download: "", click() {} }) };
  await ctx.pasteSheetTemplate();
  URL.createObjectURL = origCreate;
  URL.revokeObjectURL = origRevoke;
  assert.equal(paths[0], "/api/owner/tipsheet-template?mode=history");
});