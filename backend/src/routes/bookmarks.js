import { Router } from "express";
import {
  db,
  bookmarksTable,
  bookmarkFoldersTable,
  resourcesTable,
  usersTable,
  collegesTable,
  categoriesTable,
  ratingsTable,
} from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/folders", requireAuth, async (req, res) => {
  try {
    const folders = await db
      .select()
      .from(bookmarkFoldersTable)
      .where(eq(bookmarkFoldersTable.userId, req.user.id))
      .orderBy(bookmarkFoldersTable.name);
    res.json(folders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to list folders" });
  }
});

router.post("/folders", requireAuth, async (req, res) => {
  try {
    const { name, color } = req.body || {};
    if (!name?.trim()) return res.status(400).json({ message: "Folder name is required" });
    const [folder] = await db
      .insert(bookmarkFoldersTable)
      .values({
        userId: req.user.id,
        name: name.trim(),
        color: color || "#539BF5",
      })
      .returning();
    res.status(201).json(folder);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to create folder" });
  }
});

router.delete("/folders/:folderId", requireAuth, async (req, res) => {
  try {
    const folderId = Number(req.params.folderId);
    await db
      .update(bookmarksTable)
      .set({ folderId: null })
      .where(and(eq(bookmarksTable.userId, req.user.id), eq(bookmarksTable.folderId, folderId)));
    await db
      .delete(bookmarkFoldersTable)
      .where(and(eq(bookmarkFoldersTable.id, folderId), eq(bookmarkFoldersTable.userId, req.user.id)));
    res.json({ message: "Folder deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to delete folder" });
  }
});

router.get("/", requireAuth, async (req, res) => {
  try {
    const userBookmarks = await db
      .select({ resourceId: bookmarksTable.resourceId, folderId: bookmarksTable.folderId })
      .from(bookmarksTable)
      .where(eq(bookmarksTable.userId, req.user.id));

    if (userBookmarks.length === 0) {
      return res.json([]);
    }

    const resourceIds = userBookmarks.map((b) => b.resourceId);
    const folderMap = Object.fromEntries(userBookmarks.map((b) => [b.resourceId, b.folderId]));

    const rawResources = await db
      .select()
      .from(resourcesTable)
      .where(and(inArray(resourcesTable.id, resourceIds), eq(resourcesTable.isArchived, false)));

    const isAdmin = ["admin", "super_admin"].includes(req.user.role);
    const visibleResources = rawResources.filter(
      (r) => r.status === "approved" || r.uploaderId === req.user.id || isAdmin,
    );

    if (visibleResources.length === 0) return res.json([]);

    const uploaderIds = [...new Set(visibleResources.map((r) => r.uploaderId))];
    const collegeIds = [...new Set(visibleResources.map((r) => r.collegeId).filter(Boolean))];
    const categoryIds = [...new Set(visibleResources.map((r) => r.categoryId).filter(Boolean))];

    const [users, colleges, categories, allRatings] = await Promise.all([
      db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, uploaderIds)),
      collegeIds.length > 0
        ? db.select({ id: collegesTable.id, name: collegesTable.name }).from(collegesTable).where(inArray(collegesTable.id, collegeIds))
        : [],
      categoryIds.length > 0
        ? db.select({ id: categoriesTable.id, name: categoriesTable.name }).from(categoriesTable).where(inArray(categoriesTable.id, categoryIds))
        : [],
      db.select({ resourceId: ratingsTable.resourceId, rating: ratingsTable.rating }).from(ratingsTable).where(inArray(ratingsTable.resourceId, resourceIds)),
    ]);

    const userMap = Object.fromEntries(users.map((u) => [u.id, u.name]));
    const collegeMap = Object.fromEntries(colleges.map((c) => [c.id, c.name]));
    const categoryMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
    const ratingsByResource = {};
    for (const rt of allRatings) {
      if (!ratingsByResource[rt.resourceId]) ratingsByResource[rt.resourceId] = [];
      ratingsByResource[rt.resourceId].push(rt.rating);
    }

    res.json(
      visibleResources.map((r) => {
        const ratings = ratingsByResource[r.id] || [];
        const avgRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
        return {
          ...r,
          uploaderName: userMap[r.uploaderId] || "Unknown",
          collegeName: collegeMap[r.collegeId] || null,
          categoryName: categoryMap[r.categoryId] || null,
          averageRating: avgRating,
          ratingCount: ratings.length,
          folderId: folderMap[r.id] || null,
          isBookmarked: true,
        };
      }),
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to get bookmarks" });
  }
});

router.post("/:resourceId", requireAuth, async (req, res) => {
  try {
    const resourceId = Number(req.params.resourceId);
    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      return res.status(400).json({ error: "Validation error", message: "Invalid resource ID" });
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
      return res.status(403).json({ error: "Forbidden", message: "Cannot bookmark an unavailable resource" });
    }

    let folderId = null;
    if (req.body?.folderId !== undefined && req.body?.folderId !== null && req.body?.folderId !== "") {
      folderId = Number(req.body.folderId);
      if (!Number.isInteger(folderId) || folderId <= 0) {
        return res.status(400).json({ error: "Validation error", message: "Invalid folder ID" });
      }
      const [folder] = await db
        .select({ id: bookmarkFoldersTable.id, userId: bookmarkFoldersTable.userId })
        .from(bookmarkFoldersTable)
        .where(eq(bookmarkFoldersTable.id, folderId))
        .limit(1);
      if (!folder || folder.userId !== req.user.id) {
        return res.status(403).json({ error: "Forbidden", message: "Invalid or unauthorized bookmark folder" });
      }
    }

    const existing = await db
      .select()
      .from(bookmarksTable)
      .where(and(eq(bookmarksTable.userId, req.user.id), eq(bookmarksTable.resourceId, resourceId)))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(bookmarksTable).values({ userId: req.user.id, resourceId, folderId });
    } else if (folderId !== null) {
      await db.update(bookmarksTable).set({ folderId }).where(eq(bookmarksTable.id, existing[0].id));
    }
    res.json({ message: "Bookmarked" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to bookmark" });
  }
});

router.put("/:resourceId/folder", requireAuth, async (req, res) => {
  try {
    const resourceId = Number(req.params.resourceId);
    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      return res.status(400).json({ error: "Validation error", message: "Invalid resource ID" });
    }
    let folderId = null;
    if (req.body?.folderId !== undefined && req.body?.folderId !== null && req.body?.folderId !== "") {
      folderId = Number(req.body.folderId);
      if (!Number.isInteger(folderId) || folderId <= 0) {
        return res.status(400).json({ error: "Validation error", message: "Invalid folder ID" });
      }
      const [folder] = await db
        .select({ id: bookmarkFoldersTable.id, userId: bookmarkFoldersTable.userId })
        .from(bookmarkFoldersTable)
        .where(eq(bookmarkFoldersTable.id, folderId))
        .limit(1);
      if (!folder || folder.userId !== req.user.id) {
        return res.status(403).json({ error: "Forbidden", message: "Invalid or unauthorized bookmark folder" });
      }
    }
    await db
      .update(bookmarksTable)
      .set({ folderId })
      .where(and(eq(bookmarksTable.userId, req.user.id), eq(bookmarksTable.resourceId, resourceId)));
    res.json({ message: "Bookmark folder updated" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/:resourceId", requireAuth, async (req, res) => {
  try {
    const resourceId = Number(req.params.resourceId);
    await db
      .delete(bookmarksTable)
      .where(and(eq(bookmarksTable.userId, req.user.id), eq(bookmarksTable.resourceId, resourceId)));
    res.json({ message: "Bookmark removed" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to remove bookmark" });
  }
});

export default router;
