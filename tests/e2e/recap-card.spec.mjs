import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SHOTS = process.env.E2E_SHOTS_DIR || path.join(os.tmpdir(), "tipdash-e2e");
mkdirSync(SHOTS, { recursive: true });
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function startSite() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      const file = url.pathname === "/" ? "/index.html" : url.pathname;
      const fp = path.join(root, file.replace(/^\//, ""));
      try {
        const data = readFileSync(fp);
        const ext = path.extname(fp);
        const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
        res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end("no");
      }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

const tier = (marks, units) => ({ marks, wins: marks.split("W").length - 1, bets: marks.length, graded: marks.length, units });
const month = { label: "December", units: 12.35, bets: 61 };
const best = { name: "Horse 8", odds: 4, units: 3 };
const DAILY = {
  ok: true, kind: "daily", period: "2026-12-26", label: "Sat 26 Dec", live: false, prev: "2026-12-25", next: "2026-12-27",
  summary: { bets: 8, wins: 3, strike_rate: 37.5, net_units: 2.6, roi: 32.5, pushes: 0, voids: 0, marks: "LWLLLWLW", days: [],
    tiers: { free: tier("LWLL", -0.2), extra: tier("LWLW", 2.8), premium: tier("LWLLLWLW", 2.6) }, best, tipsters: [], month },
};
const day = (name, marks, units) => (marks ? Object.assign({ day: name }, tier(marks, units)) : { day: name, graded: 0 });
const WEEKLY = {
  ok: true, kind: "weekly", period: "2026-W52", label: "21\u201327 Dec", live: false, prev: "2026-W51", next: "2026-W53",
  summary: { bets: 31, wins: 7, strike_rate: 22.6, net_units: -6.45, roi: -20.8, pushes: 0, voids: 0, marks: "",
    days: [day("Mon"), day("Tue"), day("Wed", "WLLLLLW", 0.6), day("Thu", "LLLLLW", -2.8), day("Fri"), day("Sat", "LWLLLWLW", 2.6), day("Sun", "LLLLWLLLLL", -6.85)],
    tiers: { free: tier("WLLLLLLLLWLLLLLL", -8.35), extra: tier("LLWLWLWLWWLLLLL", 1.9), premium: tier("WLLLLLWLLLLLWLWLLLWLWLLLLWLLLLL", -6.45) },
    best, tipsters: [{ username: "Alex", units: 1.4 }, { username: "Sam", units: -7.85 }], month, prev: { graded: 28, net_units: 4.1 } },
};

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

test.describe("recap card", () => {
  let server, base;
  test.beforeAll(async () => { server = await startSite(); base = `http://127.0.0.1:${server.address().port}/`; });
  test.afterAll(async () => { if (server) server.close(); });

  async function boot(page, cardStatus = 200) {
    const calls = [], errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (!url.host.includes("afl-tipster-bot.onrender.com")) { await route.continue(); return; }
      const headers = {
        "Access-Control-Allow-Origin": route.request().headers().origin || "*", "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      };
      if (route.request().method() === "OPTIONS") { await route.fulfill({ status: 204, headers }); return; }
      let status = 200, body = { ok: true, games: [], tips: [] };
      if (url.pathname === "/api/servers") body = { role: "mod", servers: [{ guild_id: "1", display_name: "Test", enabled: 1, subscription_active: 1, won: 7, lost: 4, profit_units: 6.2, roi: 42, queued: 0 }], follower_servers: [] };
      else if (url.pathname === "/api/server") body = { settings: { guild_id: "1", display_name: "Test", enabled: 1, can_admin: true }, stats: { won: 7, lost: 4, push: 0, profit_units: 6.2, roi: 42, queued: 0, strike_rate: 58, followers: 3, settled: 11, staked_units: 14 }, tips: { settled: [], queued: [] }, months: [], month: "" };
      else if (url.pathname === "/api/terms/status") body = { ok: true, version: "1.0", accepted: true };
      else if (url.pathname === "/api/auto-recap/card") {
        calls.push(url.search);
        status = cardStatus;
        body = status !== 200 ? { error: "x" } : url.searchParams.get("period") === "2026-12-27"
          ? { ok: true, kind: "daily", period: "2026-12-27", label: "Sun 27 Dec", live: true, prev: "2026-12-26", next: null, summary: null }
          : url.searchParams.get("kind") === "weekly" ? WEEKLY : DAILY;
      }
      await route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
    });
    await page.addInitScript(() => {
      localStorage.setItem("tipbot_token", "t." + btoa(JSON.stringify({ exp: 4102444800 })) + ".x");
      localStorage.setItem("tipbot_auth_epoch", "2");
      localStorage.setItem("tipbot_theme", "apex");
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator("#overview .scard").filter({ hasText: "Test" }).click();
    await page.waitForSelector("#recap-panel .panel-hd", { timeout: 20000 });
    return { calls, errors };
  }

  test("opens on demand, switches to weekly and steps between days", async ({ page }) => {
    const { calls, errors } = await boot(page);
    expect(calls).toEqual([]);
    await page.click("#recap-panel .panel-hd");
    const card = page.locator("#recap-card");
    await expect(card.locator(".rc-net")).toHaveText("+2.60 U");
    await page.locator("#recap-panel").screenshot({ style: ".mnav,.bottom-nav,nav{visibility:hidden!important}", path: path.join(SHOTS, "recap_daily_390.png") });
    await card.locator('[data-rc-go="next"]').click();
    await expect(card).toContainText("Nothing settled yet.");
    await expect(card.locator('[data-rc-go="next"]')).toBeDisabled();
    await card.locator('[data-rc-kind="weekly"]').click();
    await expect(card.locator(".rc-day")).toHaveCount(7);
    await page.locator("#recap-panel").screenshot({ style: ".mnav,.bottom-nav,nav{visibility:hidden!important}", path: path.join(SHOTS, "recap_weekly_390.png") });
    const wide = await card.evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(wide).toBe(false);
    expect(calls.length).toBe(3);
    expect(errors).toEqual([]);
  });

  test("an older TipBot shows a plain note", async ({ page }) => {
    const { errors } = await boot(page, 404);
    await page.click("#recap-panel .panel-hd");
    await expect(page.locator("#recap-card")).toContainText("available for this server yet");
    expect(errors).toEqual([]);
  });
});
