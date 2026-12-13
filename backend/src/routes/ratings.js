import { Router } from "express";
import { db, ratingsTable, resourcesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";

const router = Router({ mergeParams: true });

router.post("/", requireAuth, async (req, res) => {
  try {
    const resourceId = Number(req.params.id);
    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      return res.status(400).json({ error: "Validation error", message: "Invalid resource ID" });
    }

    const rawRating = Number(req.body?.rating);
    if (!Number.isInteger(rawRating) || rawRating < 1 || rawRating > 5) {
      return res.status(400).json({ error: "Validation error", message: "Rating must be an integer between 1 and 5" });
    }

    const [resource] = await db
      .select({ id: resourcesTable.id, status: resourcesTable.status, isArchived: resourcesTable.isArchived, uploaderId: resourcesTable.uploaderId })
      .from(resourcesTable)
      .where(eq(resourcesTable.id, resourceId))
      .limit(1);

    if (!resource) {
      return res.status(404).json({ error: "Not found", message: "Resource not found" });
    }

    const isAdmin = ["admin", "super_admin"].includes(req.user.role);
    if ((resource.status !== "approved" || resource.isArchived) && resource.uploaderId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: "Forbidden", message: "Cannot rate an unavailable resource" });
    }

    const existing = await db
      .select()
      .from(ratingsTable)
      .where(and(eq(ratingsTable.userId, req.user.id), eq(ratingsTable.resourceId, resourceId)))
      .limit(1);

    if (existing.length > 0) {
      await db.update(ratingsTable).set({ rating: rawRating }).where(eq(ratingsTable.id, existing[0].id));
    } else {
      await db.insert(ratingsTable).values({
        userId: req.user.id,
        resourceId,
        rating: rawRating,
      });
    }

    res.json({ message: "Rating saved" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to save rating" });
  }
});

export default router;
