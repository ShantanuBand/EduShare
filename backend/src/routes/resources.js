import { Router } from "express";
import {
  db,
  resourcesTable,
  usersTable,
  collegesTable,
  categoriesTable,
  ratingsTable,
  bookmarksTable,
  likesTable,
  commentsTable,
  downloadHistoryTable,
  recentViewsTable,
  universitiesTable,
  filesTable,
  pyqQuestionsTable,
  aiDocumentsTable,
  aiDocumentChunksTable,
} from "@workspace/db";
import { eq, and, ilike, sql, desc, inArray, or } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validate.js";
import { syncResourceSearchIndex, removeResourceSearchIndex } from "../services/ai/search.js";
import {
  ListResourcesQueryParams,
  CreateResourceBody,
  GetResourceParams,
  UpdateResourceParams,
  UpdateResourceBody,
  DeleteResourceParams,
  IncrementDownloadParams,
} from "@workspace/api-zod";

const router = Router();

export function isSafeFileUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("/api/files/") || trimmed.startsWith("/uploads/")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

async function enrichResources(rawResources, userId) {
  if (rawResources.length === 0) return [];

  const uploaderIds = [...new Set(rawResources.map((r) => r.uploaderId).filter(Boolean))];
  const collegeIds = [...new Set(rawResources.map((r) => r.collegeId).filter(Boolean))];
  const categoryIds = [...new Set(rawResources.map((r) => r.categoryId).filter(Boolean))];
  const universityIds = [...new Set(rawResources.map((r) => r.universityId).filter(Boolean))];
  const resourceIds = rawResources.map((r) => r.id);

  const [
    users,
    colleges,
    categories,
    universities,
    allRatings,
    allLikes,
    userBookmarks,
    userLikes,
  ] = await Promise.all([
    uploaderIds.length > 0
      ? db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, uploaderIds))
      : [],
    collegeIds.length > 0
      ? db.select({ id: collegesTable.id, name: collegesTable.name, university: collegesTable.university }).from(collegesTable).where(inArray(collegesTable.id, collegeIds))
      : [],
    categoryIds.length > 0
      ? db.select({ id: categoriesTable.id, name: categoriesTable.name }).from(categoriesTable).where(inArray(categoriesTable.id, categoryIds))
      : [],
    universityIds.length > 0
      ? db.select({ id: universitiesTable.id, name: universitiesTable.name }).from(universitiesTable).where(inArray(universitiesTable.id, universityIds))
      : [],
    db.select({ resourceId: ratingsTable.resourceId, rating: ratingsTable.rating }).from(ratingsTable).where(inArray(ratingsTable.resourceId, resourceIds)),
    db.select({ resourceId: likesTable.resourceId, count: sql`count(*)` }).from(likesTable).where(inArray(likesTable.resourceId, resourceIds)).groupBy(likesTable.resourceId),
    userId
      ? db.select({ resourceId: bookmarksTable.resourceId }).from(bookmarksTable).where(eq(bookmarksTable.userId, userId))
      : [],
    userId
      ? db.select({ resourceId: likesTable.resourceId }).from(likesTable).where(eq(likesTable.userId, userId))
      : [],
  ]);

  const userMap = Object.fromEntries(users.map((u) => [u.id, u.name]));
  const collegeMap = Object.fromEntries(colleges.map((c) => [c.id, c]));
  const categoryMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const universityMap = Object.fromEntries(universities.map((u) => [u.id, u.name]));
  const likesMap = Object.fromEntries(allLikes.map((l) => [l.resourceId, Number(l.count)]));
  const bookmarkedIds = new Set(userBookmarks.map((b) => b.resourceId));
  const likedIds = new Set(userLikes.map((l) => l.resourceId));

  const ratingsByResource = {};
  for (const rt of allRatings) {
    if (!ratingsByResource[rt.resourceId]) ratingsByResource[rt.resourceId] = [];
    ratingsByResource[rt.resourceId].push(rt.rating);
  }

  return rawResources.map((r) => {
    const ratings = ratingsByResource[r.id] || [];
    const avgRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
    const col = collegeMap[r.collegeId];

    return {
      id: r.id,
      title: r.title,
      description: r.description,
      fileName: r.fileName,
      fileType: r.fileType,
      fileSize: r.fileSize,
      fileUrl: r.fileUrl,
      subject: r.subject,
      subjectCode: r.subjectCode || null,
      course: r.course || null,
      branch: r.branch,
      semester: r.semester,
      topic: r.topic,
      academicYear: r.academicYear,
      examYear: r.examYear || null,
      examType: r.examType,
      tags: r.tags || [],
      downloadCount: r.downloadCount,
      viewCount: r.viewCount,
      status: r.status,
      isArchived: Boolean(r.isArchived),
      uploaderId: r.uploaderId,
      uploaderName: userMap[r.uploaderId] || "Unknown",
      universityId: r.universityId || null,
      universityName: r.universityName || universityMap[r.universityId] || col?.university || null,
      collegeId: r.collegeId,
      collegeName: col?.name || null,
      categoryId: r.categoryId,
      categoryName: categoryMap[r.categoryId] || null,
      averageRating: avgRating,
      ratingCount: ratings.length,
      likesCount: likesMap[r.id] || 0,
      isLiked: likedIds.has(r.id),
      isBookmarked: bookmarkedIds.has(r.id),
      createdAt: r.createdAt,
    };
  });
}

router.get("/suggestions", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q || q.length < 2) {
      return res.json({ suggestions: [] });
    }
    const pattern = `%${q}%`;
    const rows = await db
      .select({
        id: resourcesTable.id,
        title: resourcesTable.title,
        subject: resourcesTable.subject,
        subjectCode: resourcesTable.subjectCode,
        universityName: resourcesTable.universityName,
      })
      .from(resourcesTable)
      .where(
        and(
          eq(resourcesTable.status, "approved"),
          eq(resourcesTable.isArchived, false),
          or(
            ilike(resourcesTable.title, pattern),
            ilike(resourcesTable.subject, pattern),
            ilike(resourcesTable.subjectCode, pattern),
            ilike(resourcesTable.universityName, pattern),
          ),
        ),
      )
      .limit(8);

    const seen = new Set();
    const suggestions = [];
    for (const r of rows) {
      if (r.title && !seen.has(r.title)) {
        seen.add(r.title);
        suggestions.push({ label: r.title, type: "title", resourceId: r.id });
      }
      if (r.subject && r.subject.toLowerCase().includes(q.toLowerCase()) && !seen.has(r.subject)) {
        seen.add(r.subject);
        suggestions.push({ label: r.subject, type: "subject" });
      }
      if (r.subjectCode && r.subjectCode.toLowerCase().includes(q.toLowerCase()) && !seen.has(r.subjectCode)) {
        seen.add(r.subjectCode);
        suggestions.push({ label: r.subjectCode, type: "subjectCode" });
      }
    }
    res.json({ suggestions: suggestions.slice(0, 8) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to fetch suggestions" });
  }
});

router.get("/", validateRequest({ query: ListResourcesQueryParams }), async (req, res) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);
    const offset = (page - 1) * limit;
    const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
    const collegeId = req.query.collegeId ? Number(req.query.collegeId) : undefined;
    const universityId = req.query.universityId ? Number(req.query.universityId) : undefined;
    const university = typeof req.query.university === "string" ? req.query.university.trim() : undefined;
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const course = typeof req.query.course === "string" ? req.query.course.trim() : undefined;
    const branch = typeof req.query.branch === "string" ? req.query.branch.trim() : undefined;
    const semester = req.query.semester ? Number(req.query.semester) : undefined;
    const fileType = req.query.fileType;
    const sortBy = req.query.sortBy || "newest";
    const topic = req.query.topic;
    const subjectCode = typeof req.query.subjectCode === "string" ? req.query.subjectCode.trim() : undefined;
    const academicYear = req.query.academicYear ? Number(req.query.academicYear) : undefined;
    const examYear = req.query.examYear ? Number(req.query.examYear) : undefined;
    const examType = req.query.examType;

    const conditions = [
      eq(resourcesTable.status, "approved"),
      eq(resourcesTable.isArchived, false),
    ];

    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        sql`(
          ${resourcesTable.title} ilike ${pattern}
          OR ${resourcesTable.description} ilike ${pattern}
          OR ${resourcesTable.subject} ilike ${pattern}
          OR ${resourcesTable.subjectCode} ilike ${pattern}
          OR ${resourcesTable.topic} ilike ${pattern}
          OR ${resourcesTable.universityName} ilike ${pattern}
          OR ${resourcesTable.course} ilike ${pattern}
          OR ${resourcesTable.branch} ilike ${pattern}
          OR array_to_string(${resourcesTable.tags}, ',') ilike ${pattern}
        )`,
      );
    }
    if (collegeId) conditions.push(eq(resourcesTable.collegeId, collegeId));
    if (universityId) conditions.push(eq(resourcesTable.universityId, universityId));
    if (university) conditions.push(ilike(resourcesTable.universityName, `%${university}%`));
    if (categoryId) conditions.push(eq(resourcesTable.categoryId, categoryId));
    if (course) conditions.push(ilike(resourcesTable.course, `%${course}%`));
    if (branch) conditions.push(ilike(resourcesTable.branch, `%${branch}%`));
    if (semester) conditions.push(eq(resourcesTable.semester, semester));
    if (fileType) conditions.push(eq(resourcesTable.fileType, fileType));
    if (topic) conditions.push(ilike(resourcesTable.topic, `%${topic}%`));
    if (subjectCode) conditions.push(ilike(resourcesTable.subjectCode, `%${subjectCode}%`));
    if (academicYear) conditions.push(eq(resourcesTable.academicYear, academicYear));
    if (examYear) conditions.push(eq(resourcesTable.examYear, examYear));
    if (examType) conditions.push(eq(resourcesTable.examType, examType));

    const where = and(...conditions);

    let orderBy;
    switch (sortBy) {
      case "popular":
        orderBy = desc(resourcesTable.viewCount);
        break;
      case "mostDownloaded":
        orderBy = desc(resourcesTable.downloadCount);
        break;
      case "topRated":
        orderBy = desc(
          sql`(SELECT COALESCE(AVG(r.rating), 0) FROM ratings r WHERE r.resource_id = ${resourcesTable.id})`,
        );
        break;
      default:
        orderBy = desc(resourcesTable.createdAt);
    }

    const [{ count }] = await db
      .select({ count: sql`count(*)` })
      .from(resourcesTable)
      .where(where);
    const total = Number(count);

    const rawResources = await db
      .select()
      .from(resourcesTable)
      .where(where)
      .orderBy(orderBy)
      .limit(limit)
      .offset(offset);

    const resources = await enrichResources(rawResources, req.session?.userId);

    res.json({
      resources,
      total,
      page,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to list resources" });
  }
});

router.post("/", requireAuth, validateRequest({ body: CreateResourceBody }), async (req, res) => {
  try {
    const {
      title,
      description,
      fileName,
      fileType,
      fileSize,
      fileUrl,
      subject,
      branch,
      semester,
      topic,
      academicYear,
      examType,
      tags,
      categoryId,
      collegeId,
    } = req.body;

    if (!isSafeFileUrl(fileUrl)) {
      return res.status(400).json({
        error: "Validation error",
        message: "Invalid file URL protocol. Use uploaded file or http(s) URL.",
      });
    }

    const subjectCode = req.body.subjectCode?.trim() || null;
    const course = req.body.course?.trim() || null;
    const examYear = req.body.examYear ? Number(req.body.examYear) : null;
    const fileHash = req.body.fileHash || null;
    let universityId = req.body.universityId ? Number(req.body.universityId) : null;
    let universityName = req.body.universityName?.trim() || null;

    if (collegeId && (!universityId || !universityName)) {
      const [col] = await db
        .select({ university: collegesTable.university, universityId: collegesTable.universityId })
        .from(collegesTable)
        .where(eq(collegesTable.id, Number(collegeId)))
        .limit(1);
      if (col) {
        universityId = universityId || col.universityId || null;
        universityName = universityName || col.university || null;
      }
    }

    // Duplicate detection by fileHash or exact title+subject+semester
    if (fileHash) {
      const [dup] = await db
        .select({ id: resourcesTable.id, title: resourcesTable.title })
        .from(resourcesTable)
        .where(and(eq(resourcesTable.fileHash, fileHash), eq(resourcesTable.isArchived, false)))
        .limit(1);
      if (dup && !req.body.allowDuplicate) {
        return res.status(409).json({
          error: "Duplicate resource",
          message: `This file already exists under "${dup.title}" (ID #${dup.id}).`,
          existingResourceId: dup.id,
        });
      }
    }

    const isPrivileged = req.user.role === "admin" || req.user.role === "super_admin";
    const status = isPrivileged ? "approved" : "pending";

    const [resource] = await db
      .insert(resourcesTable)
      .values({
        title: title.trim(),
        description: description || null,
        fileName,
        fileType,
        fileSize: Number(fileSize),
        fileUrl: fileUrl.trim(),
        fileHash,
        subject: subject || null,
        subjectCode,
        course,
        branch: branch || null,
        semester: semester ? Number(semester) : null,
        topic: topic || null,
        academicYear: academicYear ? Number(academicYear) : null,
        examYear,
        examType: examType || null,
        tags: Array.isArray(tags) ? tags.filter(Boolean) : [],
        status,
        verifiedBy: isPrivileged ? req.user.id : null,
        verifiedAt: isPrivileged ? new Date() : null,
        uploaderId: req.user.id,
        universityId,
        universityName,
        collegeId: collegeId ? Number(collegeId) : null,
        categoryId: categoryId ? Number(categoryId) : null,
      })
      .returning();

    const [enriched] = await enrichResources([resource], req.user.id);
    if (resource.status === "approved") {
      syncResourceSearchIndex(resource.id).catch(() => {});
    }
    res.status(201).json(enriched);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to create resource" });
  }
});

router.get("/:id", validateRequest({ params: GetResourceParams }), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [resource] = await db
      .select()
      .from(resourcesTable)
      .where(eq(resourcesTable.id, id))
      .limit(1);
    if (!resource) {
      return res.status(404).json({ error: "Not found", message: "Resource not found" });
    }

    const userId = req.session?.userId;
    const isAdmin = req.session?.userRole === "admin" || req.session?.userRole === "super_admin";
    const isOwner = userId && resource.uploaderId === userId;

    if ((resource.status !== "approved" || resource.isArchived) && !isAdmin && !isOwner) {
      return res.status(403).json({
        error: "Forbidden",
        message: "This resource is pending review or unavailable.",
      });
    }

    await db
      .update(resourcesTable)
      .set({ viewCount: resource.viewCount + 1 })
      .where(eq(resourcesTable.id, id));

    if (userId) {
      db.insert(recentViewsTable)
        .values({ userId, resourceId: id })
        .catch(() => {});
    }

    const [enriched] = await enrichResources([{ ...resource, viewCount: resource.viewCount + 1 }], userId);

    const userRating = userId
      ? (
          await db
            .select({ rating: ratingsTable.rating })
            .from(ratingsTable)
            .where(and(eq(ratingsTable.userId, userId), eq(ratingsTable.resourceId, id)))
            .limit(1)
        )[0]?.rating || null
      : null;

    const rawComments = await db
      .select()
      .from(commentsTable)
      .where(eq(commentsTable.resourceId, id))
      .orderBy(desc(commentsTable.createdAt));

    const commenterIds = [...new Set(rawComments.map((c) => c.userId))];
    const commenters =
      commenterIds.length > 0
        ? await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, commenterIds))
        : [];
    const commenterMap = Object.fromEntries(commenters.map((u) => [u.id, u.name]));
    const comments = rawComments.map((c) => ({ ...c, userName: commenterMap[c.userId] || "Unknown" }));

    res.json({
      ...enriched,
      rejectionReason: resource.rejectionReason || null,
      comments,
      userRating,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to get resource" });
  }
});

router.put("/:id", requireAuth, validateRequest({ params: UpdateResourceParams, body: UpdateResourceBody }), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, id)).limit(1);
    if (!existing) {
      return res.status(404).json({ error: "Not found", message: "Resource not found" });
    }
    const isAdmin = req.user.role === "admin" || req.user.role === "super_admin";
    if (existing.uploaderId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: "Forbidden", message: "Not authorized" });
    }

    const { title, description, subject, branch, semester, tags, categoryId } = req.body;
    const [updated] = await db
      .update(resourcesTable)
      .set({
        title: title || existing.title,
        description: description ?? existing.description,
        subject: subject ?? existing.subject,
        subjectCode: req.body.subjectCode !== undefined ? req.body.subjectCode : existing.subjectCode,
        course: req.body.course !== undefined ? req.body.course : existing.course,
        branch: branch ?? existing.branch,
        semester: semester != null ? Number(semester) : existing.semester,
        examYear: req.body.examYear != null ? Number(req.body.examYear) : existing.examYear,
        academicYear: req.body.academicYear != null ? Number(req.body.academicYear) : existing.academicYear,
        examType: req.body.examType !== undefined ? req.body.examType : existing.examType,
        tags: tags || existing.tags,
        categoryId: categoryId != null ? Number(categoryId) : existing.categoryId,
        updatedAt: new Date(),
      })
      .where(eq(resourcesTable.id, id))
      .returning();

    const [enriched] = await enrichResources([updated], req.user.id);
    syncResourceSearchIndex(updated.id).catch(() => {});
    res.json(enriched);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to update resource" });
  }
});

router.delete("/:id", requireAuth, validateRequest({ params: DeleteResourceParams }), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(resourcesTable).where(eq(resourcesTable.id, id)).limit(1);
    if (!existing) {
      return res.status(404).json({ error: "Not found", message: "Resource not found" });
    }
    const isAdmin = req.user.role === "admin" || req.user.role === "super_admin";
    if (existing.uploaderId !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: "Forbidden", message: "Not authorized" });
    }
    await Promise.all([
      db.delete(bookmarksTable).where(eq(bookmarksTable.resourceId, id)),
      db.delete(ratingsTable).where(eq(ratingsTable.resourceId, id)),
      db.delete(commentsTable).where(eq(commentsTable.resourceId, id)),
      db.delete(likesTable).where(eq(likesTable.resourceId, id)),
      db.delete(recentViewsTable).where(eq(recentViewsTable.resourceId, id)),
      db.delete(downloadHistoryTable).where(eq(downloadHistoryTable.resourceId, id)),
      db.delete(pyqQuestionsTable).where(eq(pyqQuestionsTable.resourceId, id)),
      db.delete(aiDocumentChunksTable).where(eq(aiDocumentChunksTable.resourceId, id)),
      db.delete(aiDocumentsTable).where(eq(aiDocumentsTable.resourceId, id)),
    ]);

    await db.delete(resourcesTable).where(eq(resourcesTable.id, id));

    if (typeof existing.fileUrl === "string" && existing.fileUrl.startsWith("/api/files/")) {
      const fid = Number(existing.fileUrl.split("/api/files/")[1]);
      if (Number.isInteger(fid) && fid > 0) {
        const stillReferenced = await db
          .select({ id: resourcesTable.id })
          .from(resourcesTable)
          .where(eq(resourcesTable.fileUrl, existing.fileUrl))
          .limit(1);
        if (stillReferenced.length === 0) {
          await db.delete(filesTable).where(eq(filesTable.id, fid)).catch(() => {});
        }
      }
    }

    removeResourceSearchIndex(id).catch(() => {});
    res.json({ message: "Resource deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to delete resource" });
  }
});

router.post("/:id/download", validateRequest({ params: IncrementDownloadParams }), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db
      .select({ id: resourcesTable.id, status: resourcesTable.status, isArchived: resourcesTable.isArchived, uploaderId: resourcesTable.uploaderId })
      .from(resourcesTable)
      .where(eq(resourcesTable.id, id))
      .limit(1);
    if (!existing) {
      return res.status(404).json({ error: "Not found", message: "Resource not found" });
    }
    await db
      .update(resourcesTable)
      .set({ downloadCount: sql`${resourcesTable.downloadCount} + 1` })
      .where(eq(resourcesTable.id, id));

    if (req.session?.userId) {
      await db.insert(downloadHistoryTable).values({
        userId: req.session.userId,
        resourceId: id,
      });
    }
    res.json({ message: "Download recorded" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed" });
  }
});

export default router;
