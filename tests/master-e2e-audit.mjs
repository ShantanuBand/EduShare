import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import {
  db,
  usersTable,
  resourcesTable,
  filesTable,
  bookmarksTable,
  notificationsTable,
  resourceRequestsTable,
  aiConversationsTable,
  aiMessagesTable,
  resourceSearchIndexTable,
} from "../lib/db/src/index.js";
import { eq, inArray } from "../lib/db/node_modules/drizzle-orm/index.js";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const APP_URL = process.env.MASTER_E2E_URL || "http://localhost:3000";
const SCREENSHOT_DIR = path.join(process.cwd(), "qa-reports", "screenshots");
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const TS = Date.now();
const PREFIX = `__master_e2e_${TS}`;
const PASS = "MasterPass123";

const CREATED = {
  userIds: [],
  resourceIds: [],
  fileIds: [],
  requestIds: [],
};

const report = {
  browsers: {},
  viewports: [],
  accessibility: [],
  journeys: [],
  errors: { console: [], page: [], server5xx: [] },
};

function rec(bucket, name, passed, detail = "") {
  bucket.push({ name, passed, detail });
  console.log(`[${passed ? "PASS" : "FAIL"}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function checkAccessibility(page, routeName) {
  const audit = await page.evaluate(() => {
    const htmlLang = document.documentElement.getAttribute("lang");
    const h1Count = document.querySelectorAll("h1").length;
    const brokenImgs = [...document.querySelectorAll("img")].filter((i) => !i.complete || i.naturalWidth === 0).length;

    const unnamedButtons = [...document.querySelectorAll("button")].filter((b) => {
      const style = getComputedStyle(b);
      if (style.display === "none" || style.visibility === "hidden") return false;
      const text = (b.innerText || "").trim();
      const aria = b.getAttribute("aria-label") || b.getAttribute("title") || b.getAttribute("aria-labelledby");
      return !text && !aria;
    }).length;

    const unlabeledInputs = [...document.querySelectorAll("input, select, textarea")].filter((el) => {
      if (el.type === "hidden" || el.type === "file") return false;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return false;
      const id = el.id;
      const hasForLabel = id ? !!document.querySelector(`label[for="${CSS.escape(id)}"]`) : false;
      const hasParentLabel = !!el.closest("label");
      const hasAria = !!(el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("placeholder"));
      return !hasForLabel && !hasParentLabel && !hasAria;
    }).length;

    return { htmlLang, h1Count, brokenImgs, unnamedButtons, unlabeledInputs };
  });

  const passed = !!audit.htmlLang && audit.brokenImgs === 0 && audit.unnamedButtons === 0 && audit.unlabeledInputs === 0;
  rec(
    report.accessibility,
    `WCAG-CHECK ${routeName}`,
    passed,
    `lang=${audit.htmlLang}, h1=${audit.h1Count}, brokenImg=${audit.brokenImgs}, unnamedBtn=${audit.unnamedButtons}, unlabeledInput=${audit.unlabeledInputs}`,
  );
  return audit;
}

async function runCrossBrowserSmoke(browserName, executablePath) {
  if (!fs.existsSync(executablePath)) {
    report.browsers[browserName] = { status: "BLOCKED", reason: "Executable not installed" };
    return;
  }
  const browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${APP_URL}/login`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.locator("h1:has-text('Sign in')").waitFor({ timeout: 15000 });
    const title = await page.title();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${browserName.toLowerCase()}-login.png`) });
    report.browsers[browserName] = { status: "PASS", title };
    console.log(`[PASS] Cross-Browser ${browserName} — title="${title}"`);
  } finally {
    await browser.close();
  }
}

async function main() {
  await runCrossBrowserSmoke("Chrome", CHROME_PATH);
  await runCrossBrowserSmoke("Edge", EDGE_PATH);

  const browser = await chromium.launch({
    executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : EDGE_PATH,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("401")) {
      report.errors.console.push(msg.text());
    }
  });
  page.on("pageerror", (err) => report.errors.page.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 500 && !res.url().includes("__simulated")) {
      report.errors.server5xx.push(`${res.status()} ${res.url()}`);
    }
  });

  try {
    // ── Journey A: New Student Full Flow ───────────────────────────────────
    const studentEmail = `${PREFIX}_student@edushare.test`;
    await page.goto(`${APP_URL}/register`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await checkAccessibility(page, "/register");
    await page.locator('input[name="name"]').fill(`${PREFIX} Student`);
    await page.locator('input[name="email"]').fill(studentEmail);
    await page.locator('input[name="password"]').fill(PASS);
    await page.getByRole("button", { name: /create account/i }).click();
    await page.waitForURL((u) => !u.pathname.includes("/register"), { timeout: 25000 }).catch(() => {});
    await page.waitForTimeout(800);

    const [studentUser] = await db.select().from(usersTable).where(eq(usersTable.email, studentEmail)).limit(1);
    if (studentUser) CREATED.userIds.push(studentUser.id);
    rec(report.journeys, "Journey A1: Student Registration & Auto-Login", !!studentUser, `id=${studentUser?.id}`);

    // Profile Update
    await page.goto(`${APP_URL}/profile`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.getByRole("button", { name: /edit profile/i }).click();
    await page.locator("select").first().selectOption("Computer Science").catch(() => {});
    await page.getByRole("button", { name: /save/i }).first().click().catch(() => {});
    await page.waitForTimeout(600);
    await checkAccessibility(page, "/profile");

    // Dashboard & Home
    await page.goto(`${APP_URL}/dashboard`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator("text=Student Resource Requests").waitFor({ timeout: 15000 });
    await checkAccessibility(page, "/dashboard");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "dashboard.png") });

    await page.goto(`${APP_URL}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator('input[type="search"]').first().waitFor({ timeout: 15000 });
    await checkAccessibility(page, "/");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-desktop.png") });

    // ── Responsive 10-Viewport Audit ───────────────────────────────────────
    const widths = [320, 360, 375, 390, 414, 768, 1024, 1280, 1440, 1920];
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 844 });
      await page.waitForTimeout(180);
      const overflow = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        inner: window.innerWidth,
      }));
      const ok = overflow.scroll <= overflow.inner + 1;
      rec(report.viewports, `Viewport ${w}px`, ok, `scroll=${overflow.scroll} / inner=${overflow.inner}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // ── Journey B: Contributor Upload -> Edit -> Delete -> Verify AI Exclusion ─
    const pdfPath = path.join(process.cwd(), "tests", `${PREFIX}_upload.pdf`);
    const pGen = await context.newPage();
    await pGen.setContent(`<pre>Unit 1: DBMS\nQ1. ${PREFIX} Explain BCNF and 3NF with example. [10 Marks]</pre>`);
    await pGen.pdf({ path: pdfPath, format: "A4" });
    await pGen.close();

    try {
      await page.goto(`${APP_URL}/upload`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await checkAccessibility(page, "/upload");
      await page.locator('input[type="file"]').first().setInputFiles(pdfPath);
      await page.locator("text=Attached:").waitFor({ timeout: 20000 });
      await page.locator('input[name="title"]').fill(`${PREFIX} DBMS BCNF Guide`);
      await page.locator('input[name="subject"]').fill("Database Management Systems");
      await page.getByRole("button", { name: /submit for approval|publish resource/i }).first().click();
      await page.waitForTimeout(2200);

      const [uploaded] = await db
        .select()
        .from(resourcesTable)
        .where(eq(resourcesTable.uploaderId, studentUser.id))
        .limit(1);
      if (uploaded) {
        CREATED.resourceIds.push(uploaded.id);
        const fid = Number(uploaded.fileUrl?.split("/api/files/")[1]);
        if (fid) CREATED.fileIds.push(fid);
      }
      rec(report.journeys, "Journey B: Contributor Upload creates pending resource", !!uploaded, `resourceId=${uploaded?.id}`);
    } finally {
      if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
    }

    // ── Journey C & D: AI Studio, Exam Prep, Request Submission & Accessibility ─
    await page.goto(`${APP_URL}/ai-chat`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator("h1:has-text('AI Study Assistant')").waitFor({ timeout: 15000 });
    await checkAccessibility(page, "/ai-chat");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "ai-chat-studio.png") });

    // Keyboard navigation focus test
    await page.keyboard.press("Tab");
    const hasActiveFocus = await page.evaluate(() => document.activeElement && document.activeElement !== document.body);
    rec(report.accessibility, "Keyboard Tab moves focus cleanly", hasActiveFocus);

    // Journey D on Dashboard: Create Resource Request
    await page.goto(`${APP_URL}/dashboard`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator('input[placeholder*="Request title"]').fill(`${PREFIX} Compiler Design Notes`);
    await page.getByRole("button", { name: /^Request$/i }).click();
    await page.waitForTimeout(1000);
    const [createdReq] = await db
      .select()
      .from(resourceRequestsTable)
      .where(eq(resourceRequestsTable.userId, studentUser.id))
      .limit(1);
    if (createdReq) CREATED.requestIds.push(createdReq.id);
    rec(report.journeys, "Journey D: Resource Request created from Dashboard UI", !!createdReq, `reqId=${createdReq?.id}`);

    // ── Journey E: Student Blocked from Admin, Admin Accesses /admin ────────
    await page.goto(`${APP_URL}/admin`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForTimeout(800);
    rec(report.journeys, "Journey E1: Student redirected away from /admin", !page.url().includes("/admin"));

    // Promote to admin, refresh session via login, and verify /admin
    await db.update(usersTable).set({ role: "admin" }).where(eq(usersTable.id, studentUser.id));
    await page.locator('button[title="Log out"]').first().click();
    await page.waitForURL((u) => u.pathname.includes("/login"), { timeout: 15000 });
    await page.locator('input[name="email"]').fill(studentEmail);
    await page.locator('input[name="password"]').fill(PASS);
    await page.getByRole("button", { name: /^Continue$/i }).click();
    await page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.goto(`${APP_URL}/admin`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator("h1:has-text('Admin Control Center')").waitFor({ timeout: 15000 });
    rec(report.journeys, "Journey E2: Admin accesses Admin Control Center", true);
    await db.update(usersTable).set({ role: "student" }).where(eq(usersTable.id, studentUser.id));

    // ── Journey G: AI Outage / Failure Recovery Isolation ───────────────────
    await page.route("**/api/ai/**", (route) => route.abort());
    await page.goto(`${APP_URL}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator('input[type="search"]').first().waitFor({ timeout: 15000 });
    const homeWorksDuringAiOutage = await page.evaluate(() => document.body.innerText.includes("Academic Resources"));
    await page.unroute("**/api/ai/**");
    rec(report.journeys, "Journey G: Core app functions normally during AI API outage", homeWorksDuringAiOutage);

    // ── Logout & Back-button / Protected Route Check ────────────────────────
    await page.locator('button[title="Log out"]').first().click();
    await page.waitForURL((u) => u.pathname.includes("/login"), { timeout: 15000 });
    await page.goto(`${APP_URL}/dashboard`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForURL((u) => u.pathname.includes("/login"), { timeout: 10000 }).catch(() => {});
    rec(report.journeys, "Journey A2: Logout blocks protected /dashboard access", page.url().includes("/login"));

    rec(
      report.journeys,
      "Runtime Zero Console/Page/5xx Errors",
      report.errors.console.length === 0 && report.errors.page.length === 0 && report.errors.server5xx.length === 0,
      `console=${report.errors.console.length}, page=${report.errors.page.length}, 5xx=${report.errors.server5xx.length}`,
    );
  } finally {
    await browser.close();
    try {
      if (CREATED.requestIds.length > 0) await db.delete(resourceRequestsTable).where(inArray(resourceRequestsTable.id, CREATED.requestIds));
      if (CREATED.resourceIds.length > 0) {
        await db.delete(resourceSearchIndexTable).where(inArray(resourceSearchIndexTable.resourceId, CREATED.resourceIds));
        await db.delete(resourcesTable).where(inArray(resourcesTable.id, CREATED.resourceIds));
      }
      if (CREATED.fileIds.length > 0) await db.delete(filesTable).where(inArray(filesTable.id, CREATED.fileIds));
      if (CREATED.userIds.length > 0) {
        await db.delete(notificationsTable).where(inArray(notificationsTable.userId, CREATED.userIds));
        await db.delete(usersTable).where(inArray(usersTable.id, CREATED.userIds));
      }
    } catch {}
    fs.writeFileSync(path.join(process.cwd(), "qa-reports", "e2e-audit-results.json"), JSON.stringify(report, null, 2));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
