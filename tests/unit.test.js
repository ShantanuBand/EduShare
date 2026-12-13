import { describe, it, expect } from "vitest";
import { formatBytes, getFileIconColor, cn } from "../frontend/src/lib/utils.js";
import { validatePasswordStrength } from "../backend/src/routes/auth.js";
import { isSafeFileUrl } from "../backend/src/routes/resources.js";
import {
  normalizeQuestion,
  hashQuestion,
  parseQuestionsFromText,
} from "../backend/src/routes/pyq.js";

describe("Unit Tests: Frontend Utilities", () => {
  it("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 Bytes");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(1024 * 1024 * 2.5)).toBe("2.5 MB");
  });

  it("maps file types to GitHub Dark Dimmed badge classes", () => {
    expect(getFileIconColor("PDF")).toContain("#F47067");
    expect(getFileIconColor("PPTX")).toContain("#E3B341");
    expect(getFileIconColor("DOCX")).toContain("#539BF5");
    expect(getFileIconColor("XLSX")).toContain("#3FB950");
    expect(getFileIconColor("PNG")).toContain("#B083F0");
    expect(getFileIconColor("TXT")).toContain("#ADBAC7");
  });

  it("merges conditional classnames with twMerge", () => {
    expect(cn("p-2 bg-red-500", "p-4")).toBe("bg-red-500 p-4");
  });
});

describe("Unit Tests: Security & Validation Helpers", () => {
  it("enforces strong password rules (min 6 chars, letter + number)", () => {
    expect(validatePasswordStrength("12345")).toContain("at least 6");
    expect(validatePasswordStrength("abcdef")).toContain("letter and one number");
    expect(validatePasswordStrength("123456")).toContain("letter and one number");
    expect(validatePasswordStrength("Pass123")).toBeNull();
  });

  it("allows safe internal/http(s) URLs and rejects javascript/data XSS payloads", () => {
    expect(isSafeFileUrl("/api/files/12")).toBe(true);
    expect(isSafeFileUrl("/uploads/sample.pdf")).toBe(true);
    expect(isSafeFileUrl("https://example.edu.in/notes.pdf")).toBe(true);
    expect(isSafeFileUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeFileUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeFileUrl("vbscript:msgbox(1)")).toBe(false);
  });
});

describe("Unit Tests: PYQ Question Extraction & Hashing", () => {
  it("normalizes punctuation and hashes identical questions deterministically", () => {
    const q1 = "Explain Dijkstra's shortest path algorithm with an example!";
    const q2 = "explain dijkstra s shortest path algorithm with an example";
    expect(normalizeQuestion(q1)).toBe(normalizeQuestion(q2));
    expect(hashQuestion(q1)).toBe(hashQuestion(q2));
    expect(hashQuestion(q1)).toHaveLength(24);
  });

  it("extracts unit headers, questions, and marks from PYQ text", () => {
    const samplePaper = `
      Unit 1: Asymptotic Analysis & Divide and Conquer
      Q1. Explain Master Theorem with suitable recurrence examples. [10 Marks]
      Q2. Write recursive binary search algorithm and analyze time complexity. (8M)
      Unit II: Dynamic Programming
      1) Solve 0/1 Knapsack problem using dynamic programming table. [12 marks]
    `;
    const extracted = parseQuestionsFromText(samplePaper);
    expect(extracted).toHaveLength(3);
    expect(extracted[0]).toMatchObject({
      unitNumber: 1,
      unitName: "Unit 1: Asymptotic Analysis & Divide and Conquer",
      marks: 10,
    });
    expect(extracted[1]).toMatchObject({
      unitNumber: 1,
      marks: 8,
    });
    expect(extracted[2]).toMatchObject({
      unitNumber: 2,
      unitName: "Unit 2: Dynamic Programming",
      marks: 12,
    });
  });
});
