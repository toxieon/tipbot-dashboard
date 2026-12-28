// Apex must settle: its page watcher re-runs it on every DOM write, so a repeat write loops every frame.
import { test, expect } from "@playwright/test";
import { startMockSite, installApiMock, authInitScript } from "./mock-server.mjs";

const GID = "100000001";
const HOUR = 3600;
let site, base;
test.beforeAll(async () => { site = await startMockSite(); base = `http://127.0.0.1:${site.address().port}/`; });
test.afterAll(() => site.close());

async function open(page) {
  const now = Math.floor(Date.now() / 1000);
  const games = [30, 60].map((h, i) => ({id: "g" + i, game_name: `Team${i} vs Club${i}`, unixtime: now + h * HOUR, sport: "AFL", complete: 0}));
  const queued = games.map((g, i) => ({tip_id: "q" + i, display_id: "Q" + i, status: "Queued", units: 1, odds: 1.9, sport: "AFL",
    bet_type: "SGM", game_name: g.game_name, game_start: g.unixtime, legs: [{player: "Player " + i, line: 20, stat: "disposals"}]}));
  const server = {guild_id: GID, display_name: "Server", enabled: 1, subscription_active: 1, unit_size: 20, won: 20, lost: 15, profit_units: 5.5, roi: 9, queued: 2};
  const detail = {settings: {guild_id: GID, display_name: "Server", enabled: 1, unit_size: 20, can_admin: true},
    stats: {won: 24, lost: 16, push: 0, settled: 40, profit_units: 21.2, roi: 18, strike_rate: 60, queued: 2, staked_units: 40},
    tips: {settled: [], pending: [], queued}, months: [], daily_series: {}};
  await installApiMock(page);
  const json = (re, body) => page.route(re, (r) => {
    const headers = {"Access-Control-Allow-Origin": r.request().headers().origin || "*", "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Headers": "authorization,content-type"};
    return r.request().method() === "OPTIONS" ? r.fulfill({status: 204, headers})
      : r.fulfill({status: 200, contentType: "application/json", headers, body: JSON.stringify(body)});
  });
  await json(/\/api\/servers(\?|$)/, {role: "mod", servers: [server], follower_servers: []});
  await json(/\/api\/server(\?|$)/, detail);
  await json(/\/api\/upcoming(\?|$)/, {ok: true, games, tips: queued});
  await page.addInitScript(authInitScript());
  await page.addInitScript(() => localStorage.setItem("tipbot_theme", "apex"));
  await page.goto(base);
  await page.waitForFunction(() => !document.getElementById("app").hidden);
}

/** Text rewrites on the Apex-owned elements over two idle seconds. */
async function rewrites(page, selector) {
  await expect(page.locator(selector).first()).toBeAttached();
  await page.waitForTimeout(3000);
  return page.evaluate((sel) => new Promise((done) => {
    let n = 0;
    const seen = new MutationObserver((list) => { n += list.filter((r) => r.target.matches && r.target.matches(sel)).length; });
    seen.observe(document.body, {childList: true, subtree: true});
    setTimeout(() => { seen.disconnect(); done(n); }, 2000);
  }), selector);
}

test("Apex goes quiet on Home, a server page and Upcoming", async ({page}) => {
  await open(page);
  expect(await rewrites(page, '[data-fact="queued"], [data-fact="live"]')).toBeLessThan(5);
  await page.evaluate((g) => loadDetail(g), GID);
  expect(await rewrites(page, ".apex-hero-roi")).toBeLessThan(5);
  await page.evaluate((g) => openUpcoming(g, "Server"), GID);
  expect(await rewrites(page, ".apex-day")).toBeLessThan(5);
});
