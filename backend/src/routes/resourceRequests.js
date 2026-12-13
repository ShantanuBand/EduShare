import { Router } from "express";
import { z } from "zod";
import { db, resourceRequestsTable, usersTable, notificationsTable } from "@workspace/db";
import { eq, desc, inArray, sql } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validate.js";
import { sanitizeUserInput } from "../services/ai/security.js";

const router = Router();

const CreateRequestSchema = z.object({
  title: z.string().min(3).max(180),
  description: z.string().max(1000).optional().nullable(),
  subject: z.string().max(120).optional().nullable(),
  subjectCode: z.string().max(40).optional().nullable(),
  course: z.string().max(120).optional().nullable(),
  branch: z.string().max(120).optional().nullable(),
  semester: z.coerce.number().int().min(1).max(8).optional().nullable(),
  universityName: z.string().max(160).optional().nullable(),
});

const UpdateRequestSchema = z.object({
  status: z.enum(["open", "fulfilled", "closed"]).optional(),
  fulfilledResourceId: z.coerce.number().int().positive().optional().nullable(),
});

router.get("/", async (req, res) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : null;
    const query = status && ["open", "fulfilled", "closed"].includes(status)
      ? db.select().from(resourceRequestsTable).where(eq(resourceRequestsTable.status, status))
      : db.select().from(resourceRequestsTable);

    const rows = await query.orderBy(desc(resourceRequestsTable.createdAt)).limit(50);
    const userIds = [...new Set(rows.map((r) => r.userId))];
    const users = userIds.length > 0
      ? await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, userIds))
      : [];
    const nameMap = Object.fromEntries(users.map((u) => [u.id, u.name]));

    res.json(rows.map((r) => ({ ...r, requesterName: nameMap[r.userId] || "Student" })));
  } catch (err) {
    console.error("List resource requests error:", err);
    res.status(500).json({ error: "Server error", message: "Failed to load resource requests" });
  }
});

router.post("/", requireAuth, validateRequest({ body: CreateRequestSchema }), async (req, res) => {
  try {
    const body = req.body;
    const [created] = await db
      .insert(resourceRequestsTable)
      .values({
        userId: req.user.id,
        title: sanitizeUserInput(body.title, 180),
        description: body.description ? sanitizeUserInput(body.description, 1000) : null,
        subject: body.subject ? sanitizeUserInput(body.subject, 120) : null,
        subjectCode: body.subjectCode ? sanitizeUserInput(body.subjectCode, 40) : null,
        course: body.course ? sanitizeUserInput(body.course, 120) : req.user.course || null,
        branch: body.branch ? sanitizeUserInput(body.branch, 120) : req.user.branch || null,
        semester: body.semester ?? req.user.semester ?? null,
        universityName: body.universityName ? sanitizeUserInput(body.universityName, 160) : null,
        status: "open",
      })
      .returning();

    res.status(201).json({ ...created, requesterName: req.user.name });
  } catch (err) {
    console.error("Create resource request error:", err);
    res.status(500).json({ error: "Server error", message: "Failed to create resource request" });
  }
});

router.post("/:id/upvote", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Validation error", message: "Invalid request ID" });
    }
    const [existing] = await db
      .select()
      .from(resourceRequestsTable)
      .where(eq(resourceRequestsTable.id, id))
      .limit(1);
    if (!existing) return res.status(404).json({ error: "Not found", message: "Request not found" });

    const upvoters = Array.isArray(existing.upvotedBy) ? existing.upvotedBy : [];
    if (upvoters.includes(req.user.id)) {
      return res.status(409).json({
        error: "Duplicate upvote",
        message: "You have already upvoted this request",
        upvotes: existing.upvotes,
      });
    }

    const nextUpvoters = [...upvoters, req.user.id];
    const [updated] = await db
      .update(resourceRequestsTable)
      .set({
        upvotes: existing.upvotes + 1,
        upvotedBy: nextUpvoters,
        updatedAt: new Date(),
      })
      .where(eq(resourceRequestsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error("Upvote request error:", err);
    res.status(500).json({ error: "Server error", message: "Failed to upvote request" });
  }
});

router.put("/:id", requireAuth, validateRequest({ body: UpdateRequestSchema }), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Validation error", message: "Invalid request ID" });
    }
    const [existing] = await db.select().from(resourceRequestsTable).where(eq(resourceRequestsTable.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Not found", message: "Request not found" });

    const isAdmin = req.user.role === "admin" || req.user.role === "super_admin";
    if (existing.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: "Forbidden", message: "Not authorized to update this request" });
    }

    const [updated] = await db
      .update(resourceRequestsTable)
      .set({
        status: req.body.status || existing.status,
        fulfilledResourceId: req.body.fulfilledResourceId !== undefined ? req.body.fulfilledResourceId : existing.fulfilledResourceId,
        updatedAt: new Date(),
      })
      .where(eq(resourceRequestsTable.id, id))
      .returning();

    if (req.body.status === "fulfilled" && existing.status !== "fulfilled") {
      await db
        .insert(notificationsTable)
        .values({
          userId: existing.userId,
          type: "request_fulfilled",
          message: `Your resource request "${existing.title}" has been fulfilled!`,
          link: updated.fulfilledResourceId ? `/resource/${updated.fulfilledResourceId}` : "/dashboard",
        })
        .catch(() => {});
    }

    res.json(updated);
  } catch (err) {
    console.error("Update resource request error:", err);
    res.status(500).json({ error: "Server error", message: "Failed to update resource request" });
  }
});

router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Validation error", message: "Invalid request ID" });
    }
    const [existing] = await db.select().from(resourceRequestsTable).where(eq(resourceRequestsTable.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: "Not found", message: "Request not found" });

    const isAdmin = req.user.role === "admin" || req.user.role === "super_admin";
    if (existing.userId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: "Forbidden", message: "Not authorized to delete this request" });
    }

    await db.delete(resourceRequestsTable).where(eq(resourceRequestsTable.id, id));
    res.json({ message: "Request deleted" });
  } catch (err) {
    console.error("Delete resource request error:", err);
    res.status(500).json({ error: "Server error", message: "Failed to delete resource request" });
  }
});

export default router;
