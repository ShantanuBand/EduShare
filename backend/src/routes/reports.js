import { Router } from "express";
import { db, reportsTable, usersTable, resourcesTable } from "@workspace/db";
import { eq, desc, inArray } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();
const VALID_TYPES = ["resource", "user", "comment", "discussion"];
const VALID_STATUSES = ["pending", "resolved", "dismissed"];

router.post("/", requireAuth, async (req, res) => {
  try {
    const { type, targetId, reason } = req.body || {};
    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ message: "Invalid report type" });
    }
    const parsedTargetId = Number(targetId);
    if (!parsedTargetId || isNaN(parsedTargetId)) {
      return res.status(400).json({ message: "Valid targetId is required" });
    }
    if (typeof reason !== "string" || reason.trim().length < 5) {
      return res.status(400).json({ message: "Please provide a clear reason (min 5 characters)." });
    }

    const [report] = await db
      .insert(reportsTable)
      .values({
        type,
        targetId: parsedTargetId,
        reason: reason.trim(),
        reporterId: req.user.id,
      })
      .returning();
    res.status(201).json(report);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

router.get("/", requireAdmin, async (req, res) => {
  try {
    const reports = await db
      .select()
      .from(reportsTable)
      .orderBy(desc(reportsTable.createdAt));

    if (reports.length === 0) return res.json([]);

    const reporterIds = [...new Set(reports.map((r) => r.reporterId))];
    const resourceTargetIds = [...new Set(reports.filter((r) => r.type === "resource").map((r) => r.targetId))];

    const [reporters, targetResources] = await Promise.all([
      db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email }).from(usersTable).where(inArray(usersTable.id, reporterIds)),
      resourceTargetIds.length > 0
        ? db.select({ id: resourcesTable.id, title: resourcesTable.title }).from(resourcesTable).where(inArray(resourcesTable.id, resourceTargetIds))
        : [],
    ]);

    const reporterMap = Object.fromEntries(reporters.map((u) => [u.id, u]));
    const resourceMap = Object.fromEntries(targetResources.map((r) => [r.id, r.title]));

    res.json(
      reports.map((rep) => ({
        ...rep,
        reporterName: reporterMap[rep.reporterId]?.name || "Unknown",
        reporterEmail: reporterMap[rep.reporterId]?.email || null,
        targetTitle: rep.type === "resource" ? resourceMap[rep.targetId] || null : null,
      })),
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

router.put("/:id/status", requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = req.body || {};
    if (isNaN(id) || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid report id or status" });
    }
    const [report] = await db
      .update(reportsTable)
      .set({ status })
      .where(eq(reportsTable.id, id))
      .returning();
    if (!report) return res.status(404).json({ message: "Report not found" });
    res.json(report);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
