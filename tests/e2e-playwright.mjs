import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import {
  db,
  usersTable,
  resourcesTable,
  filesTable,
  bookmarksTable,
  recentViewsTable,
  downloadHistoryTable,
  searchHistoryTable,
  notificationsTable,
  examCountdownsTable,
  syllabusProgressTable,
} from "../lib/db/src/index.js";
import { eq, inArray } from "../lib/db/node_modules/drizzle-orm/index.js";

const CHROME_PATHS = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];
const executablePath = CHROME_PATHS.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error("Neither Chrome nor Edge binary was found on the machine.");
  process.exit(1);
}

const APP_URL = "http://localhost:3000";
const TS = Date.now();
const PREFIX = `__e2e_${TS}`;
const E2E_EMAIL = `${PREFIX}_user@edushare.test`;
const E2E_PASS = "Pass1234";

const createdUserIds = [];
const createdResourceIds = [];
const createdFileIds = [];

const results = [];
function record(name, passed, detail = "") {
  results.push({ name, passed, detail });
  const tag = passed ? "PASS" : "FAIL";
  console.log(`[${tag}] ${name}${detail ? ` — ${detail}` : ""}`);
}

const consoleErrors = [];
const pageErrors = [];
const serverErrors = [];

function attachListeners(page) {
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const txt = msg.text();
      // Ignore expected 401 on /api/auth/me before signing in
      if (!txt.includes("401 (Unauthorized)")) {
        consoleErrors.push(txt);
      }
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message || String(err));
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });
}

async function main() {
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  attachListeners(page);

  const timings = {};

  try {
    // 1. Unauthenticated protected route check -> redirects to /login
    const t0 = performance.now();
    await page.goto(APP_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.locator("h1:has-text('Sign in')").waitFor({ timeout: 15000 });
    timings.authRedirectLoadMs = Math.round(performance.now() - t0);
    const redirectedToLogin = page.url().includes("/login") && (await page.locator("h1").innerText()).includes("Sign in");
    record(
      "E2E-01 Protected Home redirects unauthenticated user to Sign in",
      redirectedToLogin,
      `url=${page.url()}, load=${timings.authRedirectLoadMs}ms`,
    );

    // 2. Register flow on /register
    await page.goto(`${APP_URL}/register`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator("h1:has-text('Create account')").waitFor({ timeout: 15000 });
    const authLight = await page.evaluate(() => document.body.innerText.includes("Create account"));
    await page.locator('input[name="name"]').fill(`${PREFIX} User`);
    await page.locator('input[name="email"]').fill(E2E_EMAIL);
    await page.locator('input[name="password"]').fill(E2E_PASS);
    await page.getByRole("button", { name: /create account/i }).click();
    await page.waitForURL((u) => !u.pathname.includes("/register"), { timeout: 25000 }).catch(() => {});
    await page.waitForTimeout(800);

    const [createdUser] = await db.select().from(usersTable).where(eq(usersTable.email, E2E_EMAIL.toLowerCase())).limit(1);
    if (createdUser) createdUserIds.push(createdUser.id);

    const tHome = performance.now();
    await page.goto(APP_URL, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator('input[type="search"]').first().waitFor({ timeout: 20000 });
    timings.homeAuthenticatedLoadMs = Math.round(performance.now() - tHome);
    const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    record(
      "E2E-02 Registration creates user & Home renders GitHub Dark Dimmed UI",
      !!createdUser && authLight && bodyBg.includes("28, 33, 40"),
      `userId=${createdUser?.id}, bg=${bodyBg}, load=${timings.homeAuthenticatedLoadMs}ms`,
    );

    // 3. Universal Search & Filter interaction on Home
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill("Data");
    await page.locator('a[href^="/resource/"]').first().waitFor({ timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(400);
    const resourceLinks = page.locator('a[href^="/resource/"]');
    const linkCount = await resourceLinks.count();
    record("E2E-03 Home universal search renders matching resource cards", linkCount >= 1, `cards=${linkCount}`);

    // 4. Resource Detail PDF Preview, Zoom, Fullscreen & Download Controls
    await page.goto(`${APP_URL}/resource/1`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.getByRole("button", { name: /download/i }).first().waitFor({ timeout: 15000 });
    const hasDownloadBtn = (await page.getByRole("button", { name: /download/i }).count()) > 0;
    const hasPreviewFrame = (await page.locator("iframe, embed, object").count()) > 0;
    record(
      "E2E-04 Resource Detail renders in-app PDF preview & download controls",
      hasDownloadBtn && hasPreviewFrame,
      `downloadBtn=${hasDownloadBtn}, preview=${hasPreviewFrame}`,
    );

    // 5. Language toggle EN <-> मराठी in navbar
    const langBtn = page.getByRole("button", { name: /मराठी|EN/i }).first();
    if (await langBtn.isVisible().catch(() => false)) {
      await langBtn.click();
      await page.waitForTimeout(200);
      const switchedText = await page.evaluate(() => document.body.innerText);
      const hasMarathi = /[\u0900-\u097F]/.test(switchedText);
      record("E2E-05 Bilingual EN/Marathi switcher translates UI into Devanagari", hasMarathi);
      // Toggle back to EN
      await page.getByRole("button", { name: /EN|मराठी/i }).first().click();
      await page.waitForTimeout(150);
    }

    // 6. Verify all student routes render without 404 or blank page
    const routesToCheck = [
      { path: "/dashboard", name: "Student Dashboard" },
      { path: "/pyq-analyzer", name: "PYQ Intelligence Analyzer" },
      { path: "/upload", name: "Upload Resource Page" },
      { path: "/bookmarks", name: "Bookmarks Page" },
      { path: "/profile", name: "Profile Page" },
      { path: "/assignments", name: "Assignments Section" },
      { path: "/pyq", name: "PYQ Papers Section" },
      { path: "/important-topics", name: "Important Topics Section" },
      { path: "/papers", name: "Papers Section" },
      { path: "/ai-chat", name: "AI Study Assistant" },
    ];

    for (const r of routesToCheck) {
      await page.goto(`${APP_URL}${r.path}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForFunction(() => document.body.innerText.trim().length > 40, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(250);
      const textLen = await page.evaluate(() => document.body.innerText.trim().length);
      const isNotFound = await page.evaluate(() => /404 - page not found/i.test(document.body.innerText));
      record(`E2E Route: ${r.name} (${r.path})`, textLen > 40 && !isNotFound, `chars=${textLen}`);
    }

    // 7. Real UI Upload flow check on /upload
    const tmpPdfPath = path.join(process.cwd(), "tests", `${PREFIX}_sample.pdf`);
    const pdfGenPage = await context.newPage();
    await pdfGenPage.setContent(`<pre>Unit 1: Operating Systems\nQ1. ${PREFIX} Explain Process Scheduling Algorithms cleanly. [10 Marks]</pre>`);
    await pdfGenPage.pdf({ path: tmpPdfPath, format: "A4" });
    await pdfGenPage.close();

    try {
      await page.goto(`${APP_URL}/upload`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const fileInput = page.locator('input[type="file"]').first();
      await fileInput.waitFor({ state: "attached", timeout: 15000 });
      await fileInput.setInputFiles(tmpPdfPath);
      await page.locator("text=Attached:").waitFor({ timeout: 20000 });
      await page.locator('input[name="title"]').fill(`${PREFIX} UI Uploaded PDF`);
      await page.locator('input[name="subject"]').fill("Operating Systems");
      const submitBtn = page.getByRole("button", { name: /submit for approval|publish resource/i }).first();
      await submitBtn.click();
      await page.waitForTimeout(2500);

      const uploadedRows = await db
        .select()
        .from(resourcesTable)
        .where(eq(resourcesTable.uploaderId, createdUser?.id || -1));
      for (const ur of uploadedRows) {
        createdResourceIds.push(ur.id);
        const fid = Number(ur.fileUrl?.split("/api/files/")[1]);
        if (fid) createdFileIds.push(fid);
      }
      record(
        "E2E-06 Student UI file upload creates pending resource in database",
        uploadedRows.length > 0 && uploadedRows[0].status === "pending",
        `created=${uploadedRows.length}, status=${uploadedRows[0]?.status}`,
      );
    } finally {
      if (fs.existsSync(tmpPdfPath)) fs.unlinkSync(tmpPdfPath);
    }

    // 8. Admin protection & Admin dashboard flow check
    if (createdUser) {
      await page.goto(`${APP_URL}/admin`, { waitUntil: "domcontentloaded", timeout: 15000 });
      await page.waitForTimeout(400);
      const studentAdminText = await page.evaluate(() => document.body.innerText);
      const blockedFromAdmin = !page.url().includes("/admin") && !studentAdminText.includes("Admin Control Center");
      record("E2E-07 Student UI redirects away from /admin and denies Admin Control Center", blockedFromAdmin, `url=${page.url()}`);

      // Promote test user temporarily to admin, clear stale localStorage cache, & verify Admin Dashboard renders
      await db.update(usersTable).set({ role: "admin" }).where(eq(usersTable.id, createdUser.id));
      await page.evaluate(() => localStorage.removeItem("auth_user"));
      await page.goto(`${APP_URL}/admin`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForFunction(() => document.body.innerText.includes("Admin Control Center"), { timeout: 15000 }).catch(() => {});
      const adminVisible = await page.evaluate(() => document.body.innerText.includes("Admin Control Center"));
      record("E2E-08 Admin Dashboard renders full management suite for admin role", adminVisible);
    }

    // 9. Responsive UI checks across Desktop, Laptop, Tablet, Mobile
    const viewports = [
      { label: "Desktop", width: 1440, height: 900 },
      { label: "Laptop", width: 1280, height: 720 },
      { label: "Tablet", width: 768, height: 1024 },
      { label: "Mobile", width: 390, height: 844 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(APP_URL, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.locator("header").first().waitFor({ timeout: 15000 });
      await page.waitForTimeout(300);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        hasNav: !!document.querySelector("header, nav"),
      }));
      const noOverflow = metrics.scrollWidth <= metrics.clientWidth + 2;
      record(
        `Responsive (${vp.label} ${vp.width}x${vp.height}): no horizontal overflow & visible nav`,
        noOverflow && metrics.hasNav,
        `scroll=${metrics.scrollWidth}px / viewport=${metrics.clientWidth}px`,
      );
    }

    record(
      "Runtime health: zero console errors, zero uncaught page errors, zero 5xx responses",
      consoleErrors.length === 0 && pageErrors.length === 0 && serverErrors.length === 0,
      `consoleErrors=${consoleErrors.length}, pageErrors=${pageErrors.length}, server5xx=${serverErrors.length}`,
    );

    console.log("\n[E2E MEASURED TIMINGS]:", JSON.stringify(timings));
  } finally {
    await browser.close();

    // Guaranteed DB cleanup of all temporary E2E data
    if (createdResourceIds.length > 0) {
      await db.delete(bookmarksTable).where(inArray(bookmarksTable.resourceId, createdResourceIds)).catch(() => {});
      await db.delete(recentViewsTable).where(inArray(recentViewsTable.resourceId, createdResourceIds)).catch(() => {});
      await db.delete(downloadHistoryTable).where(inArray(downloadHistoryTable.resourceId, createdResourceIds)).catch(() => {});
      await db.delete(resourcesTable).where(inArray(resourcesTable.id, createdResourceIds)).catch(() => {});
    }
    if (createdFileIds.length > 0) {
      await db.delete(filesTable).where(inArray(filesTable.id, createdFileIds)).catch(() => {});
    }
    if (createdUserIds.length > 0) {
      await db.delete(notificationsTable).where(inArray(notificationsTable.userId, createdUserIds)).catch(() => {});
      await db.delete(examCountdownsTable).where(inArray(examCountdownsTable.userId, createdUserIds)).catch(() => {});
      await db.delete(syllabusProgressTable).where(inArray(syllabusProgressTable.userId, createdUserIds)).catch(() => {});
      await db.delete(searchHistoryTable).where(inArray(searchHistoryTable.userId, createdUserIds)).catch(() => {});
      await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds)).catch(() => {});
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;
  console.log(`\nE2E SUMMARY: ${passedCount}/${results.length} passed, ${failedCount} failed.`);
  if (consoleErrors.length > 0) console.log("Console errors:", consoleErrors);
  if (pageErrors.length > 0) console.log("Page errors:", pageErrors);
  if (serverErrors.length > 0) console.log("Server 5xx errors:", serverErrors);
  if (failedCount > 0) process.exit(1);
}

main().catch((err) => {
  console.error("E2E execution fatal error:", err);
  process.exit(1);
});
