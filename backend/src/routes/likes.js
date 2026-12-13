import { Router } from "express";
import { db, likesTable, resourcesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";

const router = Router({ mergeParams: true });

router.post("/", requireAuth, async (req, res) => {
  try {
    const resourceId = Number(req.params.id);
    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      return res.status(400).json({ message: "Invalid resource ID" });
    }

    const [resource] = await db
      .select()
      .from(resourcesTable)
      .where(eq(resourcesTable.id, resourceId))
      .limit(1);

    if (!resource) {
      return res.status(404).json({ message: "Resource not found" });
    }

    const isAdmin = ["admin", "super_admin"].includes(req.user.role);
    if ((resource.status !== "approved" || resource.isArchived) && resource.uploaderId !== req.user.id && !isAdmin) {
      return res.status(403).json({ message: "Cannot like an unavailable resource" });
    }

    const [existing] = await db
      .select()
      .from(likesTable)
      .where(and(eq(likesTable.userId, req.user.id), eq(likesTable.resourceId, resourceId)))
      .limit(1);

    if (existing) {
      return res.status(400).json({ message: "Already liked" });
    }

    await db.insert(likesTable).values({
      userId: req.user.id,
      resourceId,
    });

    res.json({ message: "Liked successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

router.delete("/", requireAuth, async (req, res) => {
  try {
    const resourceId = Number(req.params.id);
    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      return res.status(400).json({ message: "Invalid resource ID" });
    }
    await db
      .delete(likesTable)
      .where(and(eq(likesTable.userId, req.user.id), eq(likesTable.resourceId, resourceId)));
    res.json({ message: "Unliked successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
