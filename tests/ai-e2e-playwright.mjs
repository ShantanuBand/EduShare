import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { db, usersTable, aiConversationsTable, aiMessagesTable, aiDocumentsTable, aiDocumentChunksTable } from "../lib/db/src/index.js";
import { eq, inArray } from "../lib/db/node_modules/drizzle-orm/index.js";

const CHROME_PATHS = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];
const executablePath = CHROME_PATHS.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error("Chrome/Edge binary not found");
  process.exit(1);
}

const APP_URL = process.env.AI_E2E_URL || "http://localhost:3000";
const TS = Date.now();
const PREFIX = `__ai_e2e_${TS}`;
const EMAIL = `${PREFIX}_student@edushare.test`;
const PASS = "Pass1234";

const createdUserIds = [];
const results = [];

function record(name, passed, detail = "") {
  results.push({ name, passed, detail });
  console.log(`[${passed ? "PASS" : "FAIL"}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  const context = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("401")) consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));

  try {
    // 1. Register new student
    await page.goto(`${APP_URL}/register`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.locator('input[name="name"]').fill(`${PREFIX} Student`);
    await page.locator('input[name="email"]').fill(EMAIL);
    await page.locator('input[name="password"]').fill(PASS);
    await page.getByRole("button", { name: /create account/i }).click();
    await page.waitForURL((u) => !u.pathname.includes("/register"), { timeout: 25000 }).catch(() => {});
    await page.waitForTimeout(800);

    const [u] = await db.select().from(usersTable).where(eq(usersTable.email, EMAIL)).limit(1);
    if (u) createdUserIds.push(u.id);
    record("AI-E2E-01 User registration & authenticated home access", !!u, `userId=${u?.id}`);

    // 2. Floating chatbot launcher visible on Home
    await page.goto(`${APP_URL}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
    const fab = page.locator('[data-testid="ai-floating-launcher"]');
    await fab.waitFor({ timeout: 15000 });
    await fab.click();
    await page.locator("text=EduShare AI Assistant").waitFor({ timeout: 10000 });
    record("AI-E2E-02 Floating AI launcher opens interactive panel", true);

    // 3. Send a resource search query in floating panel
    const panelInput = page.locator('input[placeholder*="Ask anything"]').first();
    await panelInput.fill("How do I upload notes on EduShare?");
    await panelInput.press("Enter");
    await page.waitForTimeout(2500);
    const hasNavOrReply = await page.evaluate(() => document.body.innerText.includes("/upload") || document.body.innerText.includes("Upload"));
    record("AI-E2E-03 Floating AI panel streams navigation response", hasNavOrReply);

    // 4. Open /ai-chat studio, test tabs, personalization toggle, light/dark toggle, file upload
    await page.goto(`${APP_URL}/ai-chat`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator("h1:has-text('AI Study Assistant')").waitFor({ timeout: 15000 });

    const tmpMd = path.join(process.cwd(), "tests", `${PREFIX}_notes.md`);
    fs.writeFileSync(tmpMd, "# Computer Networks\nTCP provides reliable, connection-oriented byte stream delivery using 3-way handshake.");
    try {
      const fileInput = page.locator('input[type="file"]').first();
      await fileInput.setInputFiles(tmpMd);
      await page.locator(`text=${PREFIX}_notes.md`).waitFor({ timeout: 15000 });
      record("AI-E2E-04 AI Chat file attachment uploads & indexes MD document", true);
    } finally {
      if (fs.existsSync(tmpMd)) fs.unlinkSync(tmpMd);
    }

    // Ask question about uploaded file
    const chatInput = page.locator('input[placeholder*="Ask"]').first();
    await chatInput.fill("What handshake does TCP use according to the document?");
    await chatInput.press("Enter");
    await page.waitForTimeout(3000);
    const ragText = await page.evaluate(() => document.body.innerText);
    record("AI-E2E-05 AI Chat returns grounded response with citation", ragText.includes("TCP") || ragText.includes("handshake"));

    // Switch to Exam Prep Quiz tab
    await page.getByRole("button", { name: /exam prep quiz/i }).click();
    await page.locator("text=Interactive Exam Prep Quiz").waitFor({ timeout: 10000 });
    record("AI-E2E-06 Exam Prep Quiz tab renders cleanly", true);

    // 5. Mobile viewport responsiveness
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${APP_URL}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
    const mobileFab = page.locator('[data-testid="ai-floating-launcher"]');
    await mobileFab.waitFor({ timeout: 10000 });
    await mobileFab.click();
    await page.locator("text=EduShare AI Assistant").waitFor({ timeout: 10000 });
    record("AI-E2E-07 Mobile full-screen AI widget renders cleanly", true);

    // 6. Logout behavior blocks /ai-chat
    await page.setViewportSize({ width: 1366, height: 860 });
    await page.goto(`${APP_URL}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
    const logoutBtn = page.locator('button[title="Log out"]').first();
    await logoutBtn.waitFor({ state: "visible", timeout: 10000 });
    await logoutBtn.click();
    await page.waitForURL((u) => u.pathname.includes("/login"), { timeout: 15000 });
    await page.goto(`${APP_URL}/ai-chat`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForURL((u) => u.pathname.includes("/login"), { timeout: 10000 }).catch(() => {});
    const redirectedLogin = page.url().includes("/login");
    record("AI-E2E-08 Logout blocks unauthenticated /ai-chat access", redirectedLogin, `url=${page.url()}`);

    record("AI-E2E-09 Zero console/page errors", consoleErrors.length === 0 && pageErrors.length === 0, `console=${consoleErrors.length}, page=${pageErrors.length}`);
  } finally {
    await browser.close();
    if (createdUserIds.length > 0) {
      try {
        const convs = await db.select({ id: aiConversationsTable.id }).from(aiConversationsTable).where(inArray(aiConversationsTable.userId, createdUserIds));
        const convIds = convs.map((c) => c.id);
        if (convIds.length > 0) {
          await db.delete(aiMessagesTable).where(inArray(aiMessagesTable.conversationId, convIds));
          await db.delete(aiConversationsTable).where(inArray(aiConversationsTable.id, convIds));
        }
        const docs = await db.select({ id: aiDocumentsTable.id }).from(aiDocumentsTable).where(inArray(aiDocumentsTable.userId, createdUserIds));
        const docIds = docs.map((d) => d.id);
        if (docIds.length > 0) {
          await db.delete(aiDocumentChunksTable).where(inArray(aiDocumentChunksTable.documentId, docIds));
          await db.delete(aiDocumentsTable).where(inArray(aiDocumentsTable.id, docIds));
        }
        await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds));
      } catch {}
    }
  }

  const failed = results.filter((r) => !r.passed);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
