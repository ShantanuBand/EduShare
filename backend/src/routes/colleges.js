import { Router } from "express";
import { db, collegesTable, universitiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validate.js";
import { CreateCollegeBody } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const colleges = await db
      .select()
      .from(collegesTable)
      .orderBy(collegesTable.city, collegesTable.university, collegesTable.name);

    const result = colleges.map((c) => ({
      ...c,
      memberCount: 0,
      resourceCount: 0,
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to list colleges" });
  }
});

router.post("/", requireAdmin, validateRequest({ body: CreateCollegeBody }), async (req, res) => {
  try {
    const { name, domain, city, state, university } = req.body;
    let universityId = req.body.universityId ? Number(req.body.universityId) : null;
    let universityName = university || null;

    if (universityId && !universityName) {
      const [u] = await db.select({ name: universitiesTable.name }).from(universitiesTable).where(eq(universitiesTable.id, universityId)).limit(1);
      universityName = u?.name || null;
    } else if (universityName && !universityId) {
      const [u] = await db.select({ id: universitiesTable.id }).from(universitiesTable).where(eq(universitiesTable.name, universityName)).limit(1);
      universityId = u?.id || null;
    }

    const [college] = await db
      .insert(collegesTable)
      .values({
        name: name.trim(),
        domain: domain || null,
        city: city || null,
        state: state || "Maharashtra",
        university: universityName,
        universityId,
      })
      .returning();
    res.status(201).json({ ...college, memberCount: 0, resourceCount: 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to create college" });
  }
});

router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Validation error", message: "Invalid college ID" });
    }
    const { name, domain, city, state, university, universityId } = req.body || {};
    const [updated] = await db
      .update(collegesTable)
      .set({
        ...(name ? { name: name.trim() } : {}),
        ...(domain !== undefined ? { domain: domain || null } : {}),
        ...(city !== undefined ? { city: city || null } : {}),
        ...(state !== undefined ? { state: state || "Maharashtra" } : {}),
        ...(university !== undefined ? { university: university || null } : {}),
        ...(universityId !== undefined ? { universityId: universityId ? Number(universityId) : null } : {}),
      })
      .where(eq(collegesTable.id, id))
      .returning();
    if (!updated) return res.status(404).json({ message: "College not found" });
    res.json({ ...updated, memberCount: 0, resourceCount: 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to update college" });
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Validation error", message: "Invalid college ID" });
    }
    await db.delete(collegesTable).where(eq(collegesTable.id, id));
    res.json({ message: "College deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to delete college" });
  }
});

export default router;
