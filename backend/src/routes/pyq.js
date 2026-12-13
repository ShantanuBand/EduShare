import crypto from "node:crypto";
import { Router } from "express";
import pdfParse from "pdf-parse";
import { db, pyqQuestionsTable, resourcesTable, filesTable } from "@workspace/db";
import { eq, and, ilike, desc, or, isNotNull } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

export function normalizeQuestion(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function hashQuestion(text) {
  return crypto.createHash("sha256").update(normalizeQuestion(text)).digest("hex").slice(0, 24);
}

export function parseQuestionsFromText(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const questions = [];
  let currentUnit = 1;
  let currentUnitName = "Unit 1";
  let buffer = "";

  const flush = () => {
    const cleaned = buffer.replace(/\s+/g, " ").trim();
    if (cleaned.length >= 18) {
      const marksMatch = cleaned.match(/[\[(]\s*(\d{1,2})\s*(?:m|marks?)?\s*[\])]/i);
      const marks = marksMatch ? Number(marksMatch[1]) : null;
      const questionText = cleaned.replace(/^(?:Q\.?\s*\d+[\).:\-]|\d+[\).])\s*/i, "").trim();
      if (questionText.length >= 15) {
        questions.push({
          unitNumber: currentUnit,
          unitName: currentUnitName,
          questionText,
          marks: marks && marks <= 50 ? marks : null,
        });
      }
    }
    buffer = "";
  };

  for (const line of lines) {
    const unitMatch = line.match(/^(?:unit|module)\s*[-:]?\s*(\d+|i|ii|iii|iv|v|vi)\b(.*)$/i);
    if (unitMatch) {
      flush();
      const romanMap = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6 };
      const rawU = unitMatch[1].toLowerCase();
      currentUnit = romanMap[rawU] || Number(rawU) || currentUnit;
      const extra = unitMatch[2]?.replace(/^[-:\s]+/, "").trim();
      currentUnitName = extra ? `Unit ${currentUnit}: ${extra}` : `Unit ${currentUnit}`;
      continue;
    }

    if (/^(?:Q\.?\s*\d+[\).:\-\s]|\d+[\).]\s+)/i.test(line)) {
      flush();
      buffer = line;
    } else if (buffer) {
      buffer += " " + line;
    }
  }
  flush();

  return questions.slice(0, 60);
}

router.get("/analysis", async (req, res) => {
  try {
    const university = typeof req.query.university === "string" ? req.query.university.trim() : undefined;
    const branch = typeof req.query.branch === "string" ? req.query.branch.trim() : undefined;
    const semester = req.query.semester ? Number(req.query.semester) : undefined;
    const subject = typeof req.query.subject === "string" ? req.query.subject.trim() : undefined;
    const subjectCode = typeof req.query.subjectCode === "string" ? req.query.subjectCode.trim() : undefined;
    const examYear = req.query.examYear ? Number(req.query.examYear) : undefined;
    const unitNumber = req.query.unitNumber ? Number(req.query.unitNumber) : undefined;

    const paperConditions = [
      eq(resourcesTable.status, "approved"),
      eq(resourcesTable.isArchived, false),
      or(
        eq(resourcesTable.categoryId, 2),
        eq(resourcesTable.categoryId, 5),
        eq(resourcesTable.categoryId, 7),
        isNotNull(resourcesTable.examYear),
        isNotNull(resourcesTable.examType),
      ),
    ];

    if (university) paperConditions.push(ilike(resourcesTable.universityName, `%${university}%`));
    if (branch) paperConditions.push(ilike(resourcesTable.branch, `%${branch}%`));
    if (semester) paperConditions.push(eq(resourcesTable.semester, semester));
    if (subject) paperConditions.push(ilike(resourcesTable.subject, `%${subject}%`));
    if (subjectCode) paperConditions.push(ilike(resourcesTable.subjectCode, `%${subjectCode}%`));
    if (examYear) {
      paperConditions.push(or(eq(resourcesTable.examYear, examYear), eq(resourcesTable.academicYear, examYear)));
    }

    const papers = await db
      .select({
        id: resourcesTable.id,
        title: resourcesTable.title,
        subject: resourcesTable.subject,
        subjectCode: resourcesTable.subjectCode,
        branch: resourcesTable.branch,
        semester: resourcesTable.semester,
        universityName: resourcesTable.universityName,
        examYear: resourcesTable.examYear,
        academicYear: resourcesTable.academicYear,
        examType: resourcesTable.examType,
        fileUrl: resourcesTable.fileUrl,
        downloadCount: resourcesTable.downloadCount,
        createdAt: resourcesTable.createdAt,
      })
      .from(resourcesTable)
      .where(and(...paperConditions))
      .orderBy(desc(resourcesTable.examYear), desc(resourcesTable.academicYear), desc(resourcesTable.createdAt));

    const qConditions = [
      eq(resourcesTable.status, "approved"),
      eq(resourcesTable.isArchived, false),
    ];
    if (university) qConditions.push(ilike(pyqQuestionsTable.universityName, `%${university}%`));
    if (branch) qConditions.push(ilike(pyqQuestionsTable.branch, `%${branch}%`));
    if (semester) qConditions.push(eq(pyqQuestionsTable.semester, semester));
    if (subject) qConditions.push(ilike(pyqQuestionsTable.subjectName, `%${subject}%`));
    if (subjectCode) qConditions.push(ilike(pyqQuestionsTable.subjectCode, `%${subjectCode}%`));
    if (examYear) qConditions.push(eq(pyqQuestionsTable.examYear, examYear));
    if (unitNumber) qConditions.push(eq(pyqQuestionsTable.unitNumber, unitNumber));

    const extractedRows = await db
      .select({
        id: pyqQuestionsTable.id,
        resourceId: pyqQuestionsTable.resourceId,
        universityName: pyqQuestionsTable.universityName,
        branch: pyqQuestionsTable.branch,
        semester: pyqQuestionsTable.semester,
        subjectName: pyqQuestionsTable.subjectName,
        subjectCode: pyqQuestionsTable.subjectCode,
        examYear: pyqQuestionsTable.examYear,
        unitNumber: pyqQuestionsTable.unitNumber,
        unitName: pyqQuestionsTable.unitName,
        questionText: pyqQuestionsTable.questionText,
        marks: pyqQuestionsTable.marks,
        normalizedHash: pyqQuestionsTable.normalizedHash,
        isAiGenerated: pyqQuestionsTable.isAiGenerated,
        isVerified: pyqQuestionsTable.isVerified,
        paperTitle: resourcesTable.title,
      })
      .from(pyqQuestionsTable)
      .innerJoin(resourcesTable, eq(pyqQuestionsTable.resourceId, resourcesTable.id))
      .where(and(...qConditions))
      .orderBy(pyqQuestionsTable.unitNumber, desc(pyqQuestionsTable.examYear));

    // Aggregate repeated questions strictly from real extracted rows
    const groupMap = new Map();
    const marksByBucket = new Map();
    const marksByUnit = new Map();

    for (const q of extractedRows) {
      if (!groupMap.has(q.normalizedHash)) {
        groupMap.set(q.normalizedHash, {
          normalizedHash: q.normalizedHash,
          questionText: q.questionText,
          subjectName: q.subjectName,
          subjectCode: q.subjectCode,
          unitNumber: q.unitNumber,
          unitName: q.unitName,
          marks: q.marks,
          frequency: 0,
          years: new Set(),
          sources: [],
          isVerified: q.isVerified,
          isAiGenerated: q.isAiGenerated,
        });
      }
      const grp = groupMap.get(q.normalizedHash);
      grp.frequency += 1;
      if (q.examYear) grp.years.add(q.examYear);
      if (q.isVerified) grp.isVerified = true;
      if (!grp.sources.some((s) => s.resourceId === q.resourceId)) {
        grp.sources.push({
          resourceId: q.resourceId,
          title: q.paperTitle,
          examYear: q.examYear,
        });
      }

      if (q.marks) {
        const bucket = `${q.marks} Marks`;
        marksByBucket.set(bucket, (marksByBucket.get(bucket) || 0) + 1);
        const unitKey = q.unitName || `Unit ${q.unitNumber || 1}`;
        marksByUnit.set(unitKey, (marksByUnit.get(unitKey) || 0) + q.marks);
      }
    }

    const repeatedQuestions = [...groupMap.values()]
      .map((g) => ({
        ...g,
        years: [...g.years].sort((a, b) => b - a),
      }))
      .sort((a, b) => b.frequency - a.frequency);

    const marksDistribution = [...marksByUnit.entries()].map(([unit, totalMarks]) => ({
      unit,
      totalMarks,
    }));

    const marksBuckets = [...marksByBucket.entries()].map(([label, count]) => ({
      label,
      count,
    }));

    res.json({
      papers,
      questions: extractedRows,
      repeatedQuestions,
      marksDistribution,
      marksBuckets,
    });
  } catch (err) {
    console.error("PYQ analysis error:", err);
    res.status(500).json({ error: "Server error", message: "Failed to analyze PYQs" });
  }
});

router.post("/extract/:resourceId", requireAuth, async (req, res) => {
  try {
    const resourceId = Number(req.params.resourceId);
    const [resource] = await db
      .select()
      .from(resourcesTable)
      .where(eq(resourcesTable.id, resourceId))
      .limit(1);

    if (!resource) {
      return res.status(404).json({ error: "Not found", message: "Resource not found" });
    }
    const isAdmin = req.user.role === "admin" || req.user.role === "super_admin";
    if (resource.uploaderId !== req.user.id && !isAdmin && req.user.role !== "contributor") {
      return res.status(403).json({ error: "Forbidden", message: "Not authorized to extract questions" });
    }

    if (!resource.fileUrl || !resource.fileUrl.includes("/api/files/")) {
      return res.status(400).json({ error: "Unsupported source", message: "Only uploaded PDF files in EduShare storage can be extracted." });
    }

    const fileId = parseInt(resource.fileUrl.split("/api/files/")[1], 10);
    const [fileRecord] = await db.select().from(filesTable).where(eq(filesTable.id, fileId)).limit(1);
    if (!fileRecord || !fileRecord.fileData) {
      return res.status(404).json({ error: "File not found", message: "Source PDF binary not found." });
    }

    const b64 = fileRecord.fileData.split(",")[1];
    if (!b64) {
      return res.status(422).json({ error: "Corrupted PDF", message: "Invalid file encoding." });
    }

    const pdfBuffer = Buffer.from(b64, "base64");
    const parsed = await pdfParse(pdfBuffer);
    const extractedText = parsed.text?.trim() || "";
    if (!extractedText) {
      return res.status(422).json({
        error: "No extractable text",
        message: "This PDF appears to be scanned/image-only and contains no selectable text.",
      });
    }

    const parsedQuestions = parseQuestionsFromText(extractedText);
    if (parsedQuestions.length === 0) {
      return res.status(422).json({
        error: "No numbered questions detected",
        message: "Could not detect numbered questions (e.g., Q.1, 1.) in this PDF. Admins can add questions manually.",
      });
    }

    // Replace previous unverified extraction for this resource to avoid duplicate inflation
    await db
      .delete(pyqQuestionsTable)
      .where(and(eq(pyqQuestionsTable.resourceId, resourceId), eq(pyqQuestionsTable.isVerified, false)));

    const inserted = [];
    for (const q of parsedQuestions) {
      const [row] = await db
        .insert(pyqQuestionsTable)
        .values({
          resourceId,
          universityName: resource.universityName,
          branch: resource.branch,
          semester: resource.semester,
          subjectName: resource.subject,
          subjectCode: resource.subjectCode,
          examYear: resource.examYear || resource.academicYear,
          unitNumber: q.unitNumber,
          unitName: q.unitName,
          questionText: q.questionText,
          marks: q.marks,
          normalizedHash: hashQuestion(q.questionText),
          isAiGenerated: false,
          isVerified: isAdmin,
          verifiedBy: isAdmin ? req.user.id : null,
        })
        .returning();
      inserted.push(row);
    }

    res.json({ extractedCount: inserted.length, questions: inserted });
  } catch (err) {
    console.error("PYQ extraction error:", err);
    res.status(500).json({ error: "Server error", message: "Failed to extract questions from PDF" });
  }
});

router.post("/questions", requireAdmin, async (req, res) => {
  try {
    const { resourceId, unitNumber, unitName, questionText, marks, examYear } = req.body || {};
    if (!resourceId || !questionText?.trim()) {
      return res.status(400).json({ message: "resourceId and questionText are required" });
    }
    const [resource] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, Number(resourceId))).limit(1);
    if (!resource) return res.status(404).json({ message: "Source resource not found" });

    const [created] = await db
      .insert(pyqQuestionsTable)
      .values({
        resourceId: resource.id,
        universityName: resource.universityName,
        branch: resource.branch,
        semester: resource.semester,
        subjectName: resource.subject,
        subjectCode: resource.subjectCode,
        examYear: examYear ? Number(examYear) : resource.examYear || resource.academicYear,
        unitNumber: unitNumber ? Number(unitNumber) : 1,
        unitName: unitName?.trim() || `Unit ${unitNumber || 1}`,
        questionText: questionText.trim(),
        marks: marks ? Number(marks) : null,
        normalizedHash: hashQuestion(questionText),
        isAiGenerated: false,
        isVerified: true,
        verifiedBy: req.user.id,
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save question" });
  }
});

router.put("/questions/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { questionText, unitNumber, unitName, marks, isVerified } = req.body || {};
    const [existing] = await db.select().from(pyqQuestionsTable).where(eq(pyqQuestionsTable.id, id)).limit(1);
    if (!existing) return res.status(404).json({ message: "Question not found" });

    const nextText = questionText ? questionText.trim() : existing.questionText;
    const [updated] = await db
      .update(pyqQuestionsTable)
      .set({
        questionText: nextText,
        normalizedHash: hashQuestion(nextText),
        unitNumber: unitNumber != null ? Number(unitNumber) : existing.unitNumber,
        unitName: unitName !== undefined ? unitName : existing.unitName,
        marks: marks !== undefined ? (marks ? Number(marks) : null) : existing.marks,
        isVerified: isVerified !== undefined ? Boolean(isVerified) : true,
        verifiedBy: req.user.id,
      })
      .where(eq(pyqQuestionsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to update question" });
  }
});

router.delete("/questions/:id", requireAdmin, async (req, res) => {
  try {
    await db.delete(pyqQuestionsTable).where(eq(pyqQuestionsTable.id, Number(req.params.id)));
    res.json({ message: "Question deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete question" });
  }
});

export default router;
