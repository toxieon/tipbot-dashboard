// 0.74.4: Home "Total profit" (Apex hero) shows the signed-in user's OWN units from
// /api/servers my_stats (TipBot 0.109.1+). Server cards keep each server's record.
// Missing my_stats (older TipBot) and the owner's view-as fall back to the card sum.
import { test, expect } from "@playwright/test";
import { startMockSite, authInitScript, installApiMock } from "./mock-server.mjs";

const ZERO = { won: 0, lost: 0, push: 0, pending: 0, settled: 0, units_won: 0, units_lost: 0, profit_units: 0, staked_units: 0, roi: 0 };
const SERVER_ROW = { guild_id: "1", display_name: "HorsePicksAI", enabled: 1, subscription_active: 1, unit_size: 20, won: 9, lost: 4, profit_units: 7.9, roi: 21.4, queued: 2 };

function payload(myStats, extra) {
  const row = { ...SERVER_ROW };
  if (myStats) row.my_stats = myStats;
  const body = { role: "mod", servers: [row], follower_servers: [], ...(extra || {}) };
  if (myStats) body.my_stats = myStats;
  return body;
}
function json(body) {
  return { status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(body) };
}

let baseUrl, server;
test.beforeAll(async () => {
  server = await startMockSite();
  baseUrl = `http://127.0.0.1:${server.address().port}/`;
});
test.afterAll(async () => { if (server) server.close(); });

async function openHome(page, body) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await installApiMock(page);
  await page.route(/\/api\/servers(\?|$)/, (r) => r.fulfill(json(body)));
  await page.addInitScript(authInitScript());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => { const a = document.getElementById("app"); return a && !a.hidden; });
  const hero = page.locator("#overview .apex-hero .apex-hero-num");
  await expect(hero).toBeVisible();
  return { errors, hero };
}
const heroText = (page) => page.locator("#overview .apex-hero .apex-hero-num").evaluate((el) => (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, ""));
const cardProfit = (page) => page.locator("#overview .grid .scard").first().locator(".mv.pos, .mv.neg").last().textContent();

test.describe("Home total profit uses my_stats", () => {
  test("followed nothing: hero +0.0u, server card still +7.9u", async ({ page }) => {
    const { errors } = await openHome(page, payload(ZERO));
    await expect.poll(() => heroText(page)).toContain("+0.0u");
    expect(await cardProfit(page)).toContain("7.9");
    expect(errors).toEqual([]);
  });

  test("followed some: hero shows the user's own units", async ({ page }) => {
    const mine = { ...ZERO, won: 1, lost: 2, settled: 3, units_won: 1, units_lost: 2, profit_units: -1.0, staked_units: 3, roi: -33.3 };
    await openHome(page, payload(mine));
    await expect.poll(() => heroText(page)).toContain("-1.0u");
    await expect(page.locator("#overview .apex-hero")).toHaveAttribute("data-apex-record", "1-2");
    expect(await cardProfit(page)).toContain("7.9");
  });

  test("older TipBot (no my_stats): hero falls back to the card sum", async ({ page }) => {
    await openHome(page, payload(null));
    await expect.poll(() => heroText(page)).toContain("+7.9u");
  });

  test("owner view-as never shows the owner's own my_stats", async ({ page }) => {
    await openHome(page, payload({ ...ZERO, profit_units: 4.2, won: 3, lost: 1 }, { role: "owner" }));
    await expect.poll(() => heroText(page)).toContain("+4.2u");
    await page.evaluate(() => { STATE.viewAs = STATE.servers[0]; enterHome(); });
    await expect.poll(() => heroText(page)).toContain("+7.9u");
    await page.evaluate(() => { STATE.viewAs = null; enterHome(); });
    await expect.poll(() => heroText(page)).toContain("+4.2u");
  });
});
