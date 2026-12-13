import { Router } from "express";
import {
  db,
  resourcesTable,
  downloadHistoryTable,
  recentViewsTable,
  searchHistoryTable,
  bookmarksTable,
  bookmarkFoldersTable,
  likesTable,
  announcementsTable,
  examCountdownsTable,
  syllabusProgressTable,
  usersTable,
} from "@workspace/db";
import { eq, and, desc, inArray, or } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/announcements", async (req, res) => {
  try {
    const items = await db
      .select()
      .from(announcementsTable)
      .where(eq(announcementsTable.isActive, true))
      .orderBy(desc(announcementsTable.createdAt))
      .limit(10);
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load announcements" });
  }
});

router.get("/", requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;

    const [
      viewsRows,
      downloadsRows,
      likeRows,
      bookmarkRows,
      folders,
      myUploads,
      searchRows,
      announcements,
      countdowns,
      syllabusProgress,
    ] = await Promise.all([
      db.select().from(recentViewsTable).where(eq(recentViewsTable.userId, userId)).orderBy(desc(recentViewsTable.viewedAt)).limit(20),
      db.select().from(downloadHistoryTable).where(eq(downloadHistoryTable.userId, userId)).orderBy(desc(downloadHistoryTable.downloadedAt)).limit(20),
      db.select().from(likesTable).where(eq(likesTable.userId, userId)).orderBy(desc(likesTable.createdAt)).limit(20),
      db.select().from(bookmarksTable).where(eq(bookmarksTable.userId, userId)).orderBy(desc(bookmarksTable.createdAt)),
      db.select().from(bookmarkFoldersTable).where(eq(bookmarkFoldersTable.userId, userId)).orderBy(bookmarkFoldersTable.name),
      db.select().from(resourcesTable).where(eq(resourcesTable.uploaderId, userId)).orderBy(desc(resourcesTable.createdAt)).limit(20),
      db.select().from(searchHistoryTable).where(eq(searchHistoryTable.userId, userId)).orderBy(desc(searchHistoryTable.searchedAt)).limit(15),
      db.select().from(announcementsTable).where(eq(announcementsTable.isActive, true)).orderBy(desc(announcementsTable.createdAt)).limit(5),
      db.select().from(examCountdownsTable).where(eq(examCountdownsTable.userId, userId)).orderBy(examCountdownsTable.examDate),
      db.select().from(syllabusProgressTable).where(eq(syllabusProgressTable.userId, userId)).orderBy(desc(syllabusProgressTable.updatedAt)),
    ]);

    const neededIds = [
      ...new Set([
        ...viewsRows.map((v) => v.resourceId),
        ...downloadsRows.map((d) => d.resourceId),
        ...likeRows.map((l) => l.resourceId),
        ...bookmarkRows.map((b) => b.resourceId),
      ]),
    ];

    const linkedResources =
      neededIds.length > 0
        ? await db
            .select()
            .from(resourcesTable)
            .where(and(inArray(resourcesTable.id, neededIds), eq(resourcesTable.status, "approved"), eq(resourcesTable.isArchived, false)))
        : [];
    const resMap = Object.fromEntries(linkedResources.map((r) => [r.id, r]));

    const dedupeResources = (rows, dateKey) => {
      const seen = new Set();
      const out = [];
      for (const row of rows) {
        if (!seen.has(row.resourceId) && resMap[row.resourceId]) {
          seen.add(row.resourceId);
          out.push({ ...resMap[row.resourceId], activityAt: row[dateKey] });
        }
      }
      return out.slice(0, 8);
    };

    const recConditions = [eq(resourcesTable.status, "approved"), eq(resourcesTable.isArchived, false)];
    const userBranchOrSem = [];
    if (req.user.branch) userBranchOrSem.push(eq(resourcesTable.branch, req.user.branch));
    if (req.user.semester) userBranchOrSem.push(eq(resourcesTable.semester, req.user.semester));
    if (req.user.collegeId) userBranchOrSem.push(eq(resourcesTable.collegeId, req.user.collegeId));
    if (userBranchOrSem.length > 0) recConditions.push(or(...userBranchOrSem));

    const recommended = await db
      .select()
      .from(resourcesTable)
      .where(and(...recConditions))
      .orderBy(desc(resourcesTable.downloadCount), desc(resourcesTable.createdAt))
      .limit(6);

    const recentSearches = [];
    const seenQ = new Set();
    for (const s of searchRows) {
      const q = s.query.trim();
      if (q && !seenQ.has(q.toLowerCase())) {
        seenQ.add(q.toLowerCase());
        recentSearches.push(s);
      }
      if (recentSearches.length >= 8) break;
    }

    res.json({
      recentlyViewed: dedupeResources(viewsRows, "viewedAt"),
      recentDownloads: dedupeResources(downloadsRows, "downloadedAt"),
      favorites: likeRows.map((l) => resMap[l.resourceId]).filter(Boolean),
      bookmarks: bookmarkRows.map((b) => (resMap[b.resourceId] ? { ...resMap[b.resourceId], folderId: b.folderId } : null)).filter(Boolean),
      bookmarkFolders: folders,
      recommended,
      latestUploads: myUploads,
      recentSearches,
      announcements,
      countdowns,
      syllabusProgress,
    });
  } catch (err) {
    console.error("Dashboard error:", err);
    res.status(500).json({ message: "Failed to load dashboard" });
  }
});

router.post("/search-history", requireAuth, async (req, res) => {
  try {
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    if (!query || query.length < 2) return res.status(400).json({ message: "Query too short" });
    const [saved] = await db
      .insert(searchHistoryTable)
      .values({ userId: req.user.id, query: query.slice(0, 120) })
      .returning();
    res.status(201).json(saved);
  } catch (err) {
    res.status(500).json({ message: "Failed to save search history" });
  }
});

router.post("/countdowns", requireAuth, async (req, res) => {
  try {
    const { title, subject, examDate } = req.body || {};
    if (!title?.trim() || !examDate) {
      return res.status(400).json({ message: "Title and examDate are required" });
    }
    const parsedDate = new Date(examDate);
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: "Invalid exam date" });
    }
    const [created] = await db
      .insert(examCountdownsTable)
      .values({
        userId: req.user.id,
        title: title.trim(),
        subject: subject?.trim() || null,
        examDate: parsedDate,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ message: "Failed to add countdown" });
  }
});

router.delete("/countdowns/:id", requireAuth, async (req, res) => {
  try {
    await db
      .delete(examCountdownsTable)
      .where(and(eq(examCountdownsTable.id, Number(req.params.id)), eq(examCountdownsTable.userId, req.user.id)));
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete countdown" });
  }
});

router.post("/syllabus", requireAuth, async (req, res) => {
  try {
    const { subjectId, subjectName, topic } = req.body || {};
    if (!subjectName?.trim() || !topic?.trim()) {
      return res.status(400).json({ message: "subjectName and topic are required" });
    }
    const [created] = await db
      .insert(syllabusProgressTable)
      .values({
        userId: req.user.id,
        subjectId: subjectId ? Number(subjectId) : null,
        subjectName: subjectName.trim(),
        topic: topic.trim(),
        completed: false,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ message: "Failed to add syllabus topic" });
  }
});

router.put("/syllabus/:id", requireAuth, async (req, res) => {
  try {
    const [updated] = await db
      .update(syllabusProgressTable)
      .set({ completed: Boolean(req.body?.completed), updatedAt: new Date() })
      .where(and(eq(syllabusProgressTable.id, Number(req.params.id)), eq(syllabusProgressTable.userId, req.user.id)))
      .returning();
    if (!updated) return res.status(404).json({ message: "Item not found" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: "Failed to update syllabus item" });
  }
});

router.delete("/syllabus/:id", requireAuth, async (req, res) => {
  try {
    await db
      .delete(syllabusProgressTable)
      .where(and(eq(syllabusProgressTable.id, Number(req.params.id)), eq(syllabusProgressTable.userId, req.user.id)));
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete syllabus item" });
  }
});

export default router;
