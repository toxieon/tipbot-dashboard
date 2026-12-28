// TipBot Wrapped beta card: hidden unless /api/wrapped/status allows it.
import { test, expect } from "@playwright/test";
import { startMockSite, authInitScript, installApiMock } from "./mock-server.mjs";

let baseUrl;
let server;

test.beforeAll(async () => {
  server = await startMockSite();
  baseUrl = `http://127.0.0.1:${server.address().port}/`;
});
test.afterAll(async () => {
  if (server) server.close();
});

async function boot(page) {
  await installApiMock(page);
  await page.addInitScript(authInitScript());
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => {
    const app = document.getElementById("app");
    return app && !app.hidden;
  }, { timeout: 45000 });
}

function cors(route) {
  const origin = route.request().headers().origin || "*";
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization,content-type",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  };
  if (origin !== "*") headers["Access-Control-Allow-Credentials"] = "true";
  return headers;
}

test("non-allowlisted Home shows no Wrapped card", async ({ page }) => {
  await boot(page);
  await expect(page.locator("#overview")).toBeVisible();
  await expect(page.locator("#home-wrapped")).toHaveCount(0);
  await expect(page.getByText("TipBot Wrapped")).toHaveCount(0);
  await expect(page.getByText("Racing Wrapped")).toHaveCount(0);
});

test("allowlisted Home can generate and download a Wrapped video", async ({ page }) => {
  const seen = { status: [], render: null };
  await installApiMock(page);
  await page.route("**/api/wrapped/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = cors(route);
    if (req.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
      return;
    }
    if (url.pathname === "/api/wrapped/status") {
      seen.status.push(url.search);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ allowed: true, sports: ["AFL", "Racing"], has_racing: true, has_sports: true, modes: ["auto", "sports", "racing"] }),
      });
      return;
    }
    if (url.pathname === "/api/wrapped/render" && req.method() === "POST") {
      seen.render = req.postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ job_id: "job-1", status: "queued" }),
      });
      return;
    }
    if (url.pathname === "/api/wrapped/jobs/job-1") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ job_id: "job-1", status: "completed" }),
      });
      return;
    }
    if (url.pathname === "/api/wrapped/jobs/job-1/download") {
      await route.fulfill({
        status: 200,
        contentType: "video/mp4",
        headers,
        body: Buffer.from("fake-mp4"),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", headers, body: JSON.stringify({ ok: false }) });
  });
  await page.addInitScript(authInitScript());
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  const card = page.locator("#home-wrapped");
  await expect(card).toBeVisible();
  await expect(card.getByText("TipBot Wrapped (Beta)")).toBeVisible();
  await expect(card.getByRole("button", { name: "Last 30 Days" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Last 90 Days" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Year to Date" })).toBeVisible();
  await expect(card.locator("#wr-sport")).toBeVisible();
  await expect(card.getByRole("button", { name: "Racing" })).toBeVisible();
  expect(seen.status.some((q) => q.includes("guild_id="))).toBe(true);

  await card.getByRole("button", { name: "Last 90 Days" }).click();
  await card.locator("#wr-sport").selectOption("AFL");
  await card.getByRole("button", { name: "Generate Wrapped Video" }).click();
  await expect(card.getByRole("button", { name: "Download MP4" })).toBeVisible({ timeout: 15000 });
  expect(seen.render).toMatchObject({ period: "90d", sport: "AFL", guild_id: "1" });
  expect(["auto", "sports"]).toContain(seen.render.mode);

  const downloadPromise = page.waitForEvent("download");
  await card.getByRole("button", { name: "Download MP4" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/wrapped\.mp4$/);
});

test("racing channel status labels Racing Wrapped", async ({ page }) => {
  await installApiMock(page);
  await page.route("**/api/wrapped/status**", async (route) => {
    const headers = cors(route);
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers,
      body: JSON.stringify({ allowed: true, racing_channel: true, sports: ["Racing"] }),
    });
  });
  await page.addInitScript(authInitScript());
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  const card = page.locator("#home-wrapped");
  await expect(card).toBeVisible();
  await expect(card.getByText("Racing Wrapped (Beta)")).toBeVisible();
  await expect(card.locator("#wr-sport")).toHaveCount(0);
});
