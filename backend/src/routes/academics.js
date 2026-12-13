import { Router } from "express";
import {
  db,
  universitiesTable,
  collegesTable,
  coursesTable,
  branchesTable,
  subjectsTable,
} from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();

router.get("/hierarchy", async (req, res) => {
  try {
    const [universities, colleges, courses, branches, subjects] = await Promise.all([
      db.select().from(universitiesTable).orderBy(asc(universitiesTable.name)),
      db.select().from(collegesTable).orderBy(asc(collegesTable.city), asc(collegesTable.name)),
      db.select().from(coursesTable).orderBy(asc(coursesTable.name)),
      db.select().from(branchesTable).orderBy(asc(branchesTable.name)),
      db.select().from(subjectsTable).orderBy(asc(subjectsTable.semester), asc(subjectsTable.name)),
    ]);
    res.json({ universities, colleges, courses, branches, subjects });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to load academic hierarchy" });
  }
});

// Universities CRUD
router.get("/universities", async (req, res) => {
  try {
    const universities = await db.select().from(universitiesTable).orderBy(asc(universitiesTable.name));
    res.json(universities);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to list universities" });
  }
});

router.post("/universities", requireAdmin, async (req, res) => {
  try {
    const { name, shortName, city, state, website } = req.body || {};
    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ error: "Validation error", message: "University name is required" });
    }
    const [created] = await db
      .insert(universitiesTable)
      .values({
        name: name.trim(),
        shortName: shortName?.trim() || null,
        city: city?.trim() || null,
        state: state?.trim() || "Maharashtra",
        website: website?.trim() || null,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "Conflict", message: "University already exists" });
    }
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to create university" });
  }
});

router.put("/universities/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, shortName, city, state, website } = req.body || {};
    const [updated] = await db
      .update(universitiesTable)
      .set({
        ...(name ? { name: name.trim() } : {}),
        ...(shortName !== undefined ? { shortName: shortName?.trim() || null } : {}),
        ...(city !== undefined ? { city: city?.trim() || null } : {}),
        ...(state !== undefined ? { state: state?.trim() || "Maharashtra" } : {}),
        ...(website !== undefined ? { website: website?.trim() || null } : {}),
      })
      .where(eq(universitiesTable.id, id))
      .returning();
    if (!updated) return res.status(404).json({ message: "University not found" });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to update university" });
  }
});

router.delete("/universities/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(universitiesTable).where(eq(universitiesTable.id, id));
    res.json({ message: "University deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to delete university" });
  }
});

// Courses CRUD
router.get("/courses", async (req, res) => {
  try {
    res.json(await db.select().from(coursesTable).orderBy(asc(coursesTable.name)));
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/courses", requireAdmin, async (req, res) => {
  try {
    const { name, code, universityId, durationYears, totalSemesters } = req.body || {};
    if (!name?.trim()) return res.status(400).json({ message: "Course name is required" });
    const [created] = await db
      .insert(coursesTable)
      .values({
        name: name.trim(),
        code: code?.trim() || null,
        universityId: universityId ? Number(universityId) : null,
        durationYears: durationYears ? Number(durationYears) : 4,
        totalSemesters: totalSemesters ? Number(totalSemesters) : 8,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/courses/:id", requireAdmin, async (req, res) => {
  try {
    await db.delete(coursesTable).where(eq(coursesTable.id, Number(req.params.id)));
    res.json({ message: "Course deleted" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Branches CRUD
router.get("/branches", async (req, res) => {
  try {
    res.json(await db.select().from(branchesTable).orderBy(asc(branchesTable.name)));
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/branches", requireAdmin, async (req, res) => {
  try {
    const { name, code, courseId, universityId } = req.body || {};
    if (!name?.trim()) return res.status(400).json({ message: "Branch name is required" });
    const [created] = await db
      .insert(branchesTable)
      .values({
        name: name.trim(),
        code: code?.trim() || null,
        courseId: courseId ? Number(courseId) : null,
        universityId: universityId ? Number(universityId) : null,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/branches/:id", requireAdmin, async (req, res) => {
  try {
    await db.delete(branchesTable).where(eq(branchesTable.id, Number(req.params.id)));
    res.json({ message: "Branch deleted" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Subjects CRUD
router.get("/subjects", async (req, res) => {
  try {
    res.json(await db.select().from(subjectsTable).orderBy(asc(subjectsTable.semester), asc(subjectsTable.name)));
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/subjects", requireAdmin, async (req, res) => {
  try {
    const { name, code, branchId, branchName, courseName, semester, universityId, syllabusTopics } = req.body || {};
    if (!name?.trim()) return res.status(400).json({ message: "Subject name is required" });
    const [created] = await db
      .insert(subjectsTable)
      .values({
        name: name.trim(),
        code: code?.trim() || null,
        branchId: branchId ? Number(branchId) : null,
        branchName: branchName?.trim() || null,
        courseName: courseName?.trim() || null,
        semester: semester ? Number(semester) : 1,
        universityId: universityId ? Number(universityId) : null,
        syllabusTopics: Array.isArray(syllabusTopics) ? syllabusTopics : [],
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/subjects/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, code, branchName, courseName, semester, syllabusTopics } = req.body || {};
    const [updated] = await db
      .update(subjectsTable)
      .set({
        ...(name ? { name: name.trim() } : {}),
        ...(code !== undefined ? { code: code?.trim() || null } : {}),
        ...(branchName !== undefined ? { branchName: branchName?.trim() || null } : {}),
        ...(courseName !== undefined ? { courseName: courseName?.trim() || null } : {}),
        ...(semester != null ? { semester: Number(semester) } : {}),
        ...(Array.isArray(syllabusTopics) ? { syllabusTopics } : {}),
      })
      .where(eq(subjectsTable.id, id))
      .returning();
    if (!updated) return res.status(404).json({ message: "Subject not found" });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/subjects/:id", requireAdmin, async (req, res) => {
  try {
    await db.delete(subjectsTable).where(eq(subjectsTable.id, Number(req.params.id)));
    res.json({ message: "Subject deleted" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
