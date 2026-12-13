import fs from "node:fs";
import crypto from "node:crypto";
import { chromium } from "playwright-core";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  db,
  usersTable,
  collegesTable,
  universitiesTable,
  resourcesTable,
  filesTable,
  reportsTable,
  notificationsTable,
  bookmarksTable,
  bookmarkFoldersTable,
  downloadHistoryTable,
  recentViewsTable,
  searchHistoryTable,
  examCountdownsTable,
  syllabusProgressTable,
  passwordResetTokensTable,
  pyqQuestionsTable,
} from "@workspace/db";
import { eq, inArray, sql } from "drizzle-orm";

const API_BASE = "http://localhost:5000/api";
const PROXY_BASE = "http://localhost:3000/api";

class HttpClient {
  constructor(base = API_BASE) {
    this.base = base;
    this.cookies = new Map();
  }

  _cookieHeader() {
    if (this.cookies.size === 0) return "";
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  _storeCookies(res) {
    const raw = typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : res.headers.get("set-cookie")
        ? [res.headers.get("set-cookie")]
        : [];
    for (const line of raw) {
      if (!line) continue;
      const firstPart = line.split(";")[0];
      const eqIdx = firstPart.indexOf("=");
      if (eqIdx > 0) {
        const name = firstPart.slice(0, eqIdx).trim();
        const val = firstPart.slice(eqIdx + 1).trim();
        if (val) this.cookies.set(name, val);
      }
    }
  }

  async request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const cookieStr = this._cookieHeader();
    if (cookieStr) headers.set("Cookie", cookieStr);
    if (options.json !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    const t0 = performance.now();
    const res = await fetch(`${this.base}${path}`, {
      method: options.method || "GET",
      headers,
      body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
    });
    const ms = Number((performance.now() - t0).toFixed(2));
    this._storeCookies(res);

    const contentType = res.headers.get("content-type") || "";
    let data = null;
    if (contentType.includes("application/json")) {
      data = await res.json();
    } else {
      data = Buffer.from(await res.arrayBuffer());
    }
    return { status: res.status, headers: res.headers, data, ms };
  }
}

const CHROME_EXE = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

async function generateRealPdfBuffers() {
  const browser = await chromium.launch({
    executablePath: CHROME_EXE,
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(`
      <html><body><pre style="font-family: Arial; font-size: 12px;">
Unit 1: Graph Algorithms
Q1. ${PREFIX} Explain Dijkstra shortest path algorithm with proof and time complexity. [10 Marks]
Q2. ${PREFIX} Compare Prim and Kruskal minimum spanning tree algorithms cleanly. [8 Marks]
      </pre></body></html>
    `);
    const pdf1 = Buffer.from(await page.pdf({ format: "A4" }));

    await page.setContent(`
      <html><body><pre style="font-family: Arial; font-size: 12px;">
Unit 1: Graph Algorithms
Q1. ${PREFIX} Explain Dijkstra shortest path algorithm with proof and time complexity. [10 Marks]
Q2. ${PREFIX} Explain Bellman Ford shortest path algorithm with negative cycles. [8 Marks]
      </pre></body></html>
    `);
    const pdf2 = Buffer.from(await page.pdf({ format: "A4" }));
    return { pdf1, pdf2 };
  } finally {
    await browser.close();
  }
}

const TS = Date.now();
const PREFIX = `__test_${TS}`;
const CREATED = {
  userIds: [],
  universityIds: [],
  collegeIds: [],
  resourceIds: [],
  fileIds: [],
  reportIds: [],
};

const studentEmail = `${PREFIX}_student@edushare.test`;
const studentBEmail = `${PREFIX}_student_b@edushare.test`;
const adminEmail = `${PREFIX}_admin@edushare.test`;
const TEST_PASS = "Pass1234";

const studentClient = new HttpClient();
const studentBClient = new HttpClient();
const adminClient = new HttpClient();
const anonClient = new HttpClient();

let uploadedFileUrl = "";
let uploadedFileId = null;
let uploadedFileHash = "";
let studentResourceId = null;
let rejectedResourceId = null;
let pyqResourceId1 = null;
let pyqResourceId2 = null;
let createdUniversityId = null;
let createdCollegeId = null;
let baselineCounts = {};
let realPdf1 = null;
let realPdf2 = null;

const perfMetrics = {};

beforeAll(async () => {
  const generated = await generateRealPdfBuffers();
  realPdf1 = generated.pdf1;
  realPdf2 = generated.pdf2;

  const [[uCnt], [cCnt], [rCnt], [fCnt]] = await Promise.all([
    db.select({ n: sql`count(*)` }).from(usersTable),
    db.select({ n: sql`count(*)` }).from(collegesTable),
    db.select({ n: sql`count(*)` }).from(resourcesTable),
    db.select({ n: sql`count(*)` }).from(filesTable),
  ]);
  baselineCounts = {
    users: Number(uCnt.n),
    colleges: Number(cCnt.n),
    resources: Number(rCnt.n),
    files: Number(fCnt.n),
  };
});

afterAll(async () => {
  if (CREATED.reportIds.length > 0) {
    await db.delete(reportsTable).where(inArray(reportsTable.id, CREATED.reportIds)).catch(() => {});
  }
  if (CREATED.resourceIds.length > 0) {
    await Promise.all([
      db.delete(pyqQuestionsTable).where(inArray(pyqQuestionsTable.resourceId, CREATED.resourceIds)).catch(() => {}),
      db.delete(bookmarksTable).where(inArray(bookmarksTable.resourceId, CREATED.resourceIds)).catch(() => {}),
      db.delete(recentViewsTable).where(inArray(recentViewsTable.resourceId, CREATED.resourceIds)).catch(() => {}),
      db.delete(downloadHistoryTable).where(inArray(downloadHistoryTable.resourceId, CREATED.resourceIds)).catch(() => {}),
    ]);
    await db.delete(resourcesTable).where(inArray(resourcesTable.id, CREATED.resourceIds)).catch(() => {});
  }
  if (CREATED.fileIds.length > 0) {
    await db.delete(filesTable).where(inArray(filesTable.id, CREATED.fileIds)).catch(() => {});
  }
  if (CREATED.userIds.length > 0) {
    await Promise.all([
      db.delete(notificationsTable).where(inArray(notificationsTable.userId, CREATED.userIds)).catch(() => {}),
      db.delete(bookmarkFoldersTable).where(inArray(bookmarkFoldersTable.userId, CREATED.userIds)).catch(() => {}),
      db.delete(examCountdownsTable).where(inArray(examCountdownsTable.userId, CREATED.userIds)).catch(() => {}),
      db.delete(syllabusProgressTable).where(inArray(syllabusProgressTable.userId, CREATED.userIds)).catch(() => {}),
      db.delete(searchHistoryTable).where(inArray(searchHistoryTable.userId, CREATED.userIds)).catch(() => {}),
      db.delete(passwordResetTokensTable).where(inArray(passwordResetTokensTable.userId, CREATED.userIds)).catch(() => {}),
    ]);
    await db.delete(usersTable).where(inArray(usersTable.id, CREATED.userIds)).catch(() => {});
  }
  if (CREATED.collegeIds.length > 0) {
    await db.delete(collegesTable).where(inArray(collegesTable.id, CREATED.collegeIds)).catch(() => {});
  }
  if (CREATED.universityIds.length > 0) {
    await db.delete(universitiesTable).where(inArray(universitiesTable.id, CREATED.universityIds)).catch(() => {});
  }

  console.log("\n[MEASURED PERFORMANCE METRICS (ms)]:", JSON.stringify(perfMetrics));
}, 60000);

describe("API Integration & Database Tests (TC01–TC31 + Security Audit)", () => {
  it("verifies Vite proxy (/api/healthz) and database baseline integrity", async () => {
    const proxyClient = new HttpClient(PROXY_BASE);
    const res = await proxyClient.request("/healthz");
    expect(res.status).toBe(200);
    expect(res.data.status).toBe("ok");
    perfMetrics.healthzMs = res.ms;

    expect(baselineCounts.users).toBeGreaterThanOrEqual(5);
    expect(baselineCounts.colleges).toBeGreaterThanOrEqual(450);
    expect(baselineCounts.resources).toBeGreaterThanOrEqual(4);
    expect(baselineCounts.files).toBeGreaterThanOrEqual(2);
  });

  // A. AUTHENTICATION TESTING (TC01 - TC07 + Forgot/Reset)
  it("TC01 & TC02: registers a new student, rejects weak password & duplicate email", async () => {
    const weak = await studentClient.request("/auth/register", {
      method: "POST",
      json: { name: "Weak", email: `${PREFIX}_weak@edushare.test`, password: "abc" },
    });
    expect(weak.status).toBe(400);

    const reg = await studentClient.request("/auth/register", {
      method: "POST",
      json: {
        name: `${PREFIX} Student`,
        email: studentEmail,
        password: TEST_PASS,
        branch: "Computer Engineering",
        semester: 4,
      },
    });
    expect(reg.status).toBe(201);
    expect(reg.data.user.email).toBe(studentEmail.toLowerCase());
    expect(reg.data.user.role).toBe("student");
    CREATED.userIds.push(reg.data.user.id);

    // Also register Student B & future Admin account
    const regB = await studentBClient.request("/auth/register", {
      method: "POST",
      json: { name: `${PREFIX} Student B`, email: studentBEmail, password: TEST_PASS },
    });
    expect(regB.status).toBe(201);
    CREATED.userIds.push(regB.data.user.id);

    const regAdmin = await adminClient.request("/auth/register", {
      method: "POST",
      json: { name: `${PREFIX} Admin`, email: adminEmail, password: TEST_PASS },
    });
    expect(regAdmin.status).toBe(201);
    CREATED.userIds.push(regAdmin.data.user.id);
    // Promote temporary test admin directly in DB for isolated admin tests (requireAuth reads live DB role)
    await db.update(usersTable).set({ role: "admin" }).where(eq(usersTable.id, regAdmin.data.user.id));

    // TC02 duplicate email
    const dup = await anonClient.request("/auth/register", {
      method: "POST",
      json: { name: "Dup", email: studentEmail, password: TEST_PASS },
    });
    expect([400, 409]).toContain(dup.status);
  });

  it("TC03, TC04, TC05, TC06, TC07: login validation, protected routes, RBAC denial, logout, forgot/reset password", async () => {
    // TC04 invalid credentials
    const badLogin = await anonClient.request("/auth/login", {
      method: "POST",
      json: { email: studentEmail, password: "WrongPassword99" },
    });
    expect(badLogin.status).toBe(401);

    // TC05 protected route without login
    const unauthMe = await anonClient.request("/auth/me");
    expect(unauthMe.status).toBe(401);
    const unauthDash = await anonClient.request("/dashboard");
    expect(unauthDash.status).toBe(401);

    // TC06 student tries to access admin dashboard
    const studentAdminTry = await studentClient.request("/admin/stats");
    expect(studentAdminTry.status).toBe(403);

    // TC07 logout terminates session
    const logoutRes = await studentClient.request("/auth/logout", { method: "POST" });
    expect(logoutRes.status).toBe(200);
    const afterLogoutMe = await studentClient.request("/auth/me");
    expect(afterLogoutMe.status).toBe(401);

    // Forgot & reset password flow verified at DB token layer
    const forgotRes = await anonClient.request("/auth/forgot-password", {
      method: "POST",
      json: { email: studentEmail },
    });
    expect(forgotRes.status).toBe(200);

    const rawResetToken = crypto.randomBytes(16).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawResetToken).digest("hex");
    await db.insert(passwordResetTokensTable).values({
      userId: CREATED.userIds[0],
      tokenHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const resetRes = await anonClient.request("/auth/reset-password", {
      method: "POST",
      json: { token: rawResetToken, newPassword: `${TEST_PASS}New` },
    });
    expect(resetRes.status).toBe(200);

    // TC03 login with updated credentials
    const goodLogin = await studentClient.request("/auth/login", {
      method: "POST",
      json: { email: studentEmail, password: `${TEST_PASS}New` },
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.data.user.email).toBe(studentEmail.toLowerCase());
  });

  // B. RESOURCE TESTING (TC08 - TC14 + Security upload validation)
  it("TC08, TC09, TC10, TC11: validates PDF uploads, rejects unsupported, oversized, and corrupted PDFs", async () => {
    // TC09 unsupported file (.txt)
    const txtForm = new FormData();
    txtForm.append("file", new Blob(["plain text malicious script"], { type: "text/plain" }), "bad.txt");
    const txtRes = await studentClient.request("/upload", { method: "POST", body: txtForm });
    expect(txtRes.status).toBe(400);

    // TC11 corrupted PDF (%PDF- header with invalid body)
    const corruptForm = new FormData();
    corruptForm.append("file", new Blob(["%PDF-1.4\ngarbage-corrupt-binary"], { type: "application/pdf" }), "corrupt.pdf");
    const corruptRes = await studentClient.request("/upload", { method: "POST", body: corruptForm });
    expect(corruptRes.status).toBe(400);

    // TC10 oversized >10MB file
    const bigBuf = Buffer.alloc(10 * 1024 * 1024 + 512, 0x41);
    const bigForm = new FormData();
    bigForm.append("file", new Blob([bigBuf], { type: "application/pdf" }), "oversized.pdf");
    const bigRes = await studentClient.request("/upload", { method: "POST", body: bigForm });
    expect(bigRes.status).toBe(400);
    expect(bigRes.data.error).toMatch(/too large|10MB/i);

    // TC08 valid PDF upload
    const validForm = new FormData();
    validForm.append("file", new Blob([realPdf1], { type: "application/pdf" }), `${PREFIX}_notes.pdf`);
    const validRes = await studentClient.request("/upload", { method: "POST", body: validForm });
    expect(validRes.status).toBe(200);
    expect(validRes.data.url).toMatch(/^\/api\/files\/\d+$/);
    expect(validRes.data.fileHash).toHaveLength(64);
    perfMetrics.uploadValidPdfMs = validRes.ms;

    uploadedFileUrl = validRes.data.url;
    uploadedFileId = Number(uploadedFileUrl.split("/").pop());
    uploadedFileHash = validRes.data.fileHash;
    CREATED.fileIds.push(uploadedFileId);
  });

  it("TC24 & Security: student submission enters pending queue, XSS URL blocked, IDOR blocked, duplicate fileHash rejected", async () => {
    // Security XSS: javascript: URL rejected
    const xssTry = await studentClient.request("/resources", {
      method: "POST",
      json: {
        title: `${PREFIX} XSS Attempt`,
        fileName: "xss.pdf",
        fileType: "PDF",
        fileSize: 100,
        fileUrl: "javascript:alert(1)",
        categoryId: 1,
      },
    });
    expect(xssTry.status).toBe(400);

    // TC24 valid student resource enters pending approval
    const createRes = await studentClient.request("/resources", {
      method: "POST",
      json: {
        title: `${PREFIX} SPPU Data Structures PYQ & Notes`,
        description: "End-sem paper with solutions",
        fileName: `${PREFIX}_notes.pdf`,
        fileType: "PDF",
        fileSize: 1024,
        fileUrl: uploadedFileUrl,
        fileHash: uploadedFileHash,
        subject: "Data Structures & Algorithms",
        subjectCode: `${PREFIX}_CS401`,
        course: "B.E. / B.Tech",
        branch: "Computer Engineering",
        semester: 4,
        universityName: "Savitribai Phule Pune University (SPPU)",
        examYear: 2025,
        examType: "End-Sem",
        categoryId: 2,
      },
    });
    expect(createRes.status).toBe(201);
    expect(createRes.data.status).toBe("pending");
    studentResourceId = createRes.data.id;
    CREATED.resourceIds.push(studentResourceId);

    // Duplicate hash detection
    const dupRes = await studentClient.request("/resources", {
      method: "POST",
      json: {
        title: `${PREFIX} Duplicate File`,
        fileName: "dup.pdf",
        fileType: "PDF",
        fileSize: 1024,
        fileUrl: uploadedFileUrl,
        fileHash: uploadedFileHash,
        categoryId: 1,
      },
    });
    expect(dupRes.status).toBe(409);

    // IDOR check: Student B cannot view Student A's unapproved pending resource or file
    const idorResource = await studentBClient.request(`/resources/${studentResourceId}`);
    expect(idorResource.status).toBe(403);
    const idorFile = await studentBClient.request(`/files/${uploadedFileId}`);
    expect(idorFile.status).toBe(403);
  });

  // E. ADMIN TESTING (TC26 - TC31)
  it("TC26, TC27, TC28, TC29, TC30: admin manages university, college, approves/rejects/edits materials", async () => {
    // TC26 Add university
    const univRes = await adminClient.request("/academics/universities", {
      method: "POST",
      json: {
        name: `${PREFIX} Tech University`,
        shortName: "TSTU",
        city: "Pune",
        state: "Maharashtra",
      },
    });
    expect(univRes.status).toBe(201);
    createdUniversityId = univRes.data.id;
    CREATED.universityIds.push(createdUniversityId);

    // TC27 Add affiliated college
    const colRes = await adminClient.request("/colleges", {
      method: "POST",
      json: {
        name: `${PREFIX} Engineering College`,
        city: "Pune",
        state: "Maharashtra",
        universityId: createdUniversityId,
      },
    });
    expect(colRes.status).toBe(201);
    expect(colRes.data.universityId).toBe(createdUniversityId);
    expect(colRes.data.university).toBe(`${PREFIX} Tech University`);
    createdCollegeId = colRes.data.id;
    CREATED.collegeIds.push(createdCollegeId);

    // TC28 Approve uploaded material
    const approveRes = await adminClient.request(`/admin/resources/${studentResourceId}/status`, {
      method: "PUT",
      json: { status: "approved" },
    });
    expect(approveRes.status).toBe(200);
    expect(approveRes.data.resource.status).toBe("approved");

    // Verify notification was generated for uploader
    const notifRes = await studentClient.request("/notifications");
    expect(notifRes.status).toBe(200);
    expect(notifRes.data.some((n) => n.link === `/resource/${studentResourceId}`)).toBe(true);

    // TC29 Create another submission and reject it -> stays unpublished
    const rejCreate = await studentClient.request("/resources", {
      method: "POST",
      json: {
        title: `${PREFIX} Rejected Submission`,
        fileName: "rej.pdf",
        fileType: "PDF",
        fileSize: 512,
        fileUrl: "/api/files/1",
        subject: "Physics",
        categoryId: 1,
      },
    });
    expect(rejCreate.status).toBe(201);
    rejectedResourceId = rejCreate.data.id;
    CREATED.resourceIds.push(rejectedResourceId);

    const rejectRes = await adminClient.request(`/admin/resources/${rejectedResourceId}/status`, {
      method: "PUT",
      json: { status: "rejected", reason: "Low scan quality" },
    });
    expect(rejectRes.status).toBe(200);

    const publicCheckRejected = await anonClient.request(`/resources?search=${encodeURIComponent(`${PREFIX} Rejected Submission`)}`);
    expect(publicCheckRejected.data.resources.some((r) => r.id === rejectedResourceId)).toBe(false);

    // TC30 Edit metadata
    const editRes = await adminClient.request(`/resources/${studentResourceId}`, {
      method: "PUT",
      json: {
        title: `${PREFIX} SPPU Data Structures PYQ Verified`,
        academicYear: 2025,
      },
    });
    expect(editRes.status).toBe(200);
    expect(editRes.data.title).toContain("Verified");
  });

  // B cont. & C. PREVIEW, DOWNLOAD, SEARCH & FILTERING (TC12, TC13, TC15 - TC20)
  it("TC12, TC13, TC15-TC20: PDF preview, attachment download tracking, universal search, SQLi resilience", async () => {
    // TC13 Preview PDF inline
    const previewRes = await studentClient.request(`/files/${uploadedFileId}`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers.get("content-type")).toBe("application/pdf");
    expect(previewRes.headers.get("content-disposition")).toContain("inline;");
    expect(previewRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(previewRes.data.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // TC12 Download PDF attachment + increment download counter & history
    const dlFileRes = await studentClient.request(`/files/${uploadedFileId}?download=1`);
    expect(dlFileRes.status).toBe(200);
    expect(dlFileRes.headers.get("content-disposition")).toContain("attachment;");
    perfMetrics.downloadFileMs = dlFileRes.ms;

    const dlTrackRes = await studentClient.request(`/resources/${studentResourceId}/download`, {
      method: "POST",
    });
    expect(dlTrackRes.status).toBe(200);

    // Record view by opening detail endpoint
    const detailRes = await studentClient.request(`/resources/${studentResourceId}`);
    expect(detailRes.status).toBe(200);

    // TC15 Search by subject name
    const s1 = await anonClient.request(`/resources?search=${encodeURIComponent(PREFIX)}`);
    expect(s1.status).toBe(200);
    expect(s1.data.resources.some((r) => r.id === studentResourceId)).toBe(true);
    perfMetrics.searchMs = s1.ms;

    // TC16 Search by subject code
    const s2 = await anonClient.request(`/resources?subjectCode=${encodeURIComponent(`${PREFIX}_CS401`)}`);
    expect(s2.status).toBe(200);
    expect(s2.data.resources).toHaveLength(1);

    // TC17 Filter by university + TC18 Filter by semester + TC20 Multiple combined filters
    const s3 = await anonClient.request(
      `/resources?university=${encodeURIComponent("SPPU")}&semester=4&search=${encodeURIComponent(PREFIX)}`,
    );
    expect(s3.status).toBe(200);
    expect(s3.data.resources.some((r) => r.id === studentResourceId)).toBe(true);

    // Suggestions autocomplete
    const sug = await anonClient.request(`/resources/suggestions?q=${encodeURIComponent(PREFIX)}`);
    expect(sug.status).toBe(200);
    expect(Array.isArray(sug.data.suggestions)).toBe(true);

    // TC19 Search unavailable content -> empty result
    const emptySearch = await anonClient.request(`/resources?search=${encodeURIComponent(`${PREFIX}_DOES_NOT_EXIST_999`)}`);
    expect(emptySearch.status).toBe(200);
    expect(emptySearch.data.resources).toHaveLength(0);

    // Security: SQL injection string does not crash or bypass filters
    const sqli = await anonClient.request(`/resources?search=${encodeURIComponent("' OR 1=1; DROP TABLE users; --")}`);
    expect(sqli.status).toBe(200);
    expect(Array.isArray(sqli.data.resources)).toBe(true);
  });

  // D. STUDENT DASHBOARD, BOOKMARKS, REPORTS & PYQ INTELLIGENCE (TC21-TC25 + Phase 4)
  it("TC21, TC22, TC23, TC25 & PYQ: bookmarks, folders, dashboard tracking, reports, and PYQ frequency analysis", async () => {
    // TC21 Create folder & add bookmark
    const folderRes = await studentClient.request("/bookmarks/folders", {
      method: "POST",
      json: { name: `${PREFIX} Exam Prep`, color: "#539BF5" },
    });
    expect(folderRes.status).toBe(201);

    const addBm = await studentClient.request(`/bookmarks/${studentResourceId}`, {
      method: "POST",
      json: { folderId: folderRes.data.id },
    });
    expect(addBm.status).toBe(200);

    // Add countdown, syllabus item, search history
    const cd = await studentClient.request("/dashboard/countdowns", {
      method: "POST",
      json: { title: `${PREFIX} End Sem`, subject: "DSA", examDate: "2026-12-28T10:00:00.000Z" },
    });
    expect(cd.status).toBe(201);

    const syl = await studentClient.request("/dashboard/syllabus", {
      method: "POST",
      json: { subjectName: "DSA", topic: "Dijkstra Algorithm" },
    });
    expect(syl.status).toBe(201);

    // TC23 Dashboard aggregates recent views, recent downloads, bookmarks
    const dash = await studentClient.request("/dashboard");
    expect(dash.status).toBe(200);
    perfMetrics.dashboardMs = dash.ms;
    expect(dash.data.recentDownloads.some((r) => r.id === studentResourceId)).toBe(true);
    expect(dash.data.recentlyViewed.some((r) => r.id === studentResourceId)).toBe(true);
    expect(dash.data.bookmarks.some((r) => r.id === studentResourceId)).toBe(true);
    expect(dash.data.countdowns.length).toBeGreaterThanOrEqual(1);
    expect(dash.data.syllabusProgress.length).toBeGreaterThanOrEqual(1);

    // TC22 Remove bookmark
    const remBm = await studentClient.request(`/bookmarks/${studentResourceId}`, { method: "DELETE" });
    expect(remBm.status).toBe(200);

    // TC25 Report incorrect document + admin resolves report
    const rep = await studentClient.request("/reports", {
      method: "POST",
      json: { type: "resource", targetId: studentResourceId, reason: `${PREFIX} Page 2 missing diagram` },
    });
    expect(rep.status).toBe(201);
    CREATED.reportIds.push(rep.data.id);

    const adminReps = await adminClient.request("/reports");
    expect(adminReps.status).toBe(200);
    expect(adminReps.data.some((r) => r.id === rep.data.id)).toBe(true);

    // Phase 4: PYQ extraction across two approved papers containing an identical repeated question
    const f2Form = new FormData();
    f2Form.append("file", new Blob([realPdf2], { type: "application/pdf" }), `${PREFIX}_pyq2.pdf`);
    const f2Up = await adminClient.request("/upload", { method: "POST", body: f2Form });
    expect(f2Up.status).toBe(200);
    const f2Id = Number(f2Up.data.url.split("/").pop());
    CREATED.fileIds.push(f2Id);

    const pyq2Create = await adminClient.request("/resources", {
      method: "POST",
      json: {
        title: `${PREFIX} SPPU DSA 2024 PYQ`,
        fileName: `${PREFIX}_pyq2.pdf`,
        fileType: "PDF",
        fileSize: 900,
        fileUrl: f2Up.data.url,
        fileHash: f2Up.data.fileHash,
        subject: "Data Structures & Algorithms",
        subjectCode: `${PREFIX}_CS401`,
        semester: 4,
        universityName: "Savitribai Phule Pune University (SPPU)",
        examYear: 2024,
        examType: "End-Sem",
        categoryId: 2,
      },
    });
    expect(pyq2Create.status).toBe(201);
    pyqResourceId1 = studentResourceId;
    pyqResourceId2 = pyq2Create.data.id;
    CREATED.resourceIds.push(pyqResourceId2);

    const ext1 = await adminClient.request(`/pyq/extract/${pyqResourceId1}`, { method: "POST" });
    expect(ext1.status).toBe(200);
    expect(ext1.data.extractedCount).toBeGreaterThanOrEqual(2);

    const ext2 = await adminClient.request(`/pyq/extract/${pyqResourceId2}`, { method: "POST" });
    expect(ext2.status).toBe(200);
    expect(ext2.data.extractedCount).toBeGreaterThanOrEqual(1);

    const pyqAnalysis = await anonClient.request(`/pyq/analysis?subjectCode=${encodeURIComponent(`${PREFIX}_CS401`)}`);
    expect(pyqAnalysis.status).toBe(200);
    expect(pyqAnalysis.data.papers.length).toBe(2);
    const repeated = pyqAnalysis.data.repeatedQuestions.find((q) => q.questionText.includes("Dijkstra"));
    expect(repeated).toBeTruthy();
    expect(repeated.frequency).toBe(2);
    expect(repeated.years).toEqual([2025, 2024]);
  });

  // TC31, TC14 & Security Headers + Blocked Account + Concurrent Load Performance
  it("TC31, TC14 & Security/Performance: archive/delete, security headers, blocked user invalidation, concurrent requests", async () => {
    // Security headers check
    const hdrRes = await anonClient.request("/academics/hierarchy");
    expect(hdrRes.status).toBe(200);
    expect(hdrRes.headers.get("x-powered-by")).toBeNull();
    expect(hdrRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(hdrRes.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(hdrRes.headers.get("ratelimit-limit")).toBeTruthy();
    perfMetrics.hierarchyMs = hdrRes.ms;

    // Concurrent user simulation (10 parallel search requests)
    const tConc = performance.now();
    const burst = await Promise.all(
      Array.from({ length: 10 }, () => anonClient.request("/resources?limit=12")),
    );
    const concTotalMs = Number((performance.now() - tConc).toFixed(2));
    expect(burst.every((r) => r.status === 200)).toBe(true);
    perfMetrics.concurrent10RequestsTotalMs = concTotalMs;

    // Blocked user session check
    const blockRes = await adminClient.request(`/admin/users/${CREATED.userIds[1]}/status`, {
      method: "PUT",
      json: { isBlocked: true },
    });
    expect(blockRes.status).toBe(200);
    const blockedStudentTry = await studentBClient.request("/bookmarks");
    expect(blockedStudentTry.status).toBe(403);

    // TC31 Archive & Delete resource + TC14 opening deleted resource returns 404
    const archRes = await adminClient.request(`/admin/resources/${pyqResourceId1}/archive`, {
      method: "PUT",
      json: { isArchived: true },
    });
    expect(archRes.status).toBe(200);
    const archivedGet = await anonClient.request(`/resources/${pyqResourceId1}`);
    expect(archivedGet.status).toBe(403);

    const delRes = await adminClient.request(`/resources/${pyqResourceId1}`, { method: "DELETE" });
    expect(delRes.status).toBe(200);
    const deletedGet = await anonClient.request(`/resources/${pyqResourceId1}`);
    expect(deletedGet.status).toBe(404);
  });
});
