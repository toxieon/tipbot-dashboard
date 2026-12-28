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

async function allowWrapped(page, statusFor) {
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
      const gid = url.searchParams.get("guild_id") || "";
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify(statusFor(gid)),
      });
      return;
    }
    if (url.pathname === "/api/wrapped/render" && req.method() === "POST") {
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
    await route.fulfill({ status: 404, contentType: "application/json", headers, body: JSON.stringify({ ok: false }) });
  });
}

test("changing period after a finished render drops the stale download", async ({ page }) => {
  await allowWrapped(page, () => ({ allowed: true, sports: ["AFL"], has_sports: true }));
  await page.addInitScript(authInitScript());
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  const card = page.locator("#home-wrapped");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Generate Wrapped Video" }).click();
  await expect(card.getByRole("button", { name: "Download MP4" })).toBeVisible({ timeout: 15000 });
  await card.getByRole("button", { name: "Last 90 Days" }).click();
  await expect(card.getByRole("button", { name: "Download MP4" })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Generate Wrapped Video" })).toBeVisible();
  await card.locator("#wr-sport").selectOption("AFL");
  await expect(card.getByRole("button", { name: "Download MP4" })).toHaveCount(0);
});

test("switching server clears the job and clamps mode to the new server", async ({ page }) => {
  const renders = [];
  await installApiMock(page);
  await page.route(/\/api\/servers(\?|$)/, async (route) => {
    const headers = cors(route);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers,
      body: JSON.stringify({
        role: "mod",
        servers: [
          { guild_id: "1", display_name: "One", enabled: 1, subscription_active: 1, unit_size: 20, won: 1, lost: 0, profit_units: 1, roi: 10, queued: 0 },
          { guild_id: "2", display_name: "Two", enabled: 1, subscription_active: 1, unit_size: 20, won: 1, lost: 0, profit_units: 1, roi: 10, queued: 0 },
        ],
        follower_servers: [],
      }),
    });
  });
  await page.route("**/api/wrapped/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = cors(route);
    if (req.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
      return;
    }
    if (url.pathname === "/api/wrapped/status") {
      const gid = url.searchParams.get("guild_id") || "1";
      const body = gid === "2"
        ? { allowed: true, sports: ["AFL"], has_sports: true, has_racing: false }
        : { allowed: true, sports: ["AFL", "Racing"], has_racing: true, has_sports: true, modes: ["auto", "sports", "racing"] };
      await route.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(body) });
      return;
    }
    if (url.pathname === "/api/wrapped/render" && req.method() === "POST") {
      renders.push(req.postDataJSON());
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ job_id: "job-" + renders.length, status: "queued" }),
      });
      return;
    }
    if (/\/api\/wrapped\/jobs\/job-\d+$/.test(url.pathname)) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ status: "completed" }),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", headers, body: JSON.stringify({ ok: false }) });
  });
  await page.addInitScript(authInitScript());
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  const card = page.locator("#home-wrapped");
  await expect(card).toBeVisible();
  await expect(card.locator("#wr-guild")).toBeVisible();
  await card.getByRole("button", { name: "Racing" }).click();
  await expect(card.getByText("Racing Wrapped (Beta)")).toBeVisible();
  await card.getByRole("button", { name: "Generate Wrapped Video" }).click();
  await expect(card.getByRole("button", { name: "Download MP4" })).toBeVisible({ timeout: 15000 });
  await card.locator("#wr-guild").selectOption("2");
  await expect(card.getByText("TipBot Wrapped (Beta)")).toBeVisible();
  await expect(card.getByRole("button", { name: "Download MP4" })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Racing" })).toHaveCount(0);
  await card.getByRole("button", { name: "Generate Wrapped Video" }).click();
  await expect(card.getByRole("button", { name: "Download MP4" })).toBeVisible({ timeout: 15000 });
  expect(renders.at(-1)).toMatchObject({ guild_id: "2", mode: "sports" });
});

test("a generic 400 does not claim there are too few settled tips", async ({ page }) => {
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
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ allowed: true, sports: ["AFL"], has_sports: true }),
      });
      return;
    }
    if (url.pathname === "/api/wrapped/render") {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ error: "invalid period" }),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", headers, body: JSON.stringify({ ok: false }) });
  });
  await page.addInitScript(authInitScript());
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  const card = page.locator("#home-wrapped");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Generate Wrapped Video" }).click();
  await expect(card.getByRole("alert")).toHaveText("invalid period");
  await expect(card.getByRole("alert")).not.toHaveText(/too few|not enough|insufficient/i);
});

test("a download 400 uses the download fallback, not the tips copy", async ({ page }) => {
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
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ allowed: true, sports: ["AFL"], has_sports: true }),
      });
      return;
    }
    if (url.pathname === "/api/wrapped/render") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ job_id: "job-1" }),
      });
      return;
    }
    if (url.pathname === "/api/wrapped/jobs/job-1") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ status: "completed" }),
      });
      return;
    }
    if (url.pathname === "/api/wrapped/jobs/job-1/download") {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        headers,
        body: JSON.stringify({}),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", headers, body: JSON.stringify({ ok: false }) });
  });
  await page.addInitScript(authInitScript());
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  const card = page.locator("#home-wrapped");
  await card.getByRole("button", { name: "Generate Wrapped Video" }).click();
  await expect(card.getByRole("button", { name: "Download MP4" })).toBeVisible({ timeout: 15000 });
  await card.getByRole("button", { name: "Download MP4" }).click();
  await expect(card.getByRole("alert")).toHaveText("Couldn't download the recap video.");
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
