import { Router } from "express";
import {
  db,
  usersTable,
  resourcesTable,
  collegesTable,
  universitiesTable,
  categoriesTable,
  ratingsTable,
  reportsTable,
  notificationsTable,
  announcementsTable,
} from "@workspace/db";
import { eq, sql, desc, inArray } from "drizzle-orm";
import { requireAdmin } from "../middleware/auth.js";
import { syncResourceSearchIndex } from "../services/ai/search.js";

const router = Router();
router.use(requireAdmin);

router.get("/stats", async (req, res) => {
  try {
    const [
      [{ totalUsers }],
      [{ totalResources }],
      [{ totalDownloads }],
      [{ totalColleges }],
      [{ totalUniversities }],
      [{ pendingResources }],
      [{ pendingReports }],
      popularSubjectsRes,
      recentActivities,
    ] = await Promise.all([
      db.select({ totalUsers: sql`count(*)` }).from(usersTable),
      db.select({ totalResources: sql`count(*)` }).from(resourcesTable),
      db.select({ totalDownloads: sql`coalesce(sum(download_count), 0)` }).from(resourcesTable),
      db.select({ totalColleges: sql`count(*)` }).from(collegesTable),
      db.select({ totalUniversities: sql`count(*)` }).from(universitiesTable),
      db.select({ pendingResources: sql`count(*)` }).from(resourcesTable).where(eq(resourcesTable.status, "pending")),
      db.select({ pendingReports: sql`count(*)` }).from(reportsTable).where(eq(reportsTable.status, "pending")),
      db
        .select({
          subject: resourcesTable.subject,
          count: sql`count(*)`,
          downloads: sql`coalesce(sum(download_count), 0)`,
        })
        .from(resourcesTable)
        .where(sql`${resourcesTable.subject} IS NOT NULL AND ${resourcesTable.subject} <> ''`)
        .groupBy(resourcesTable.subject)
        .orderBy(desc(sql`coalesce(sum(download_count), 0)`), desc(sql`count(*)`))
        .limit(6),
      db
        .select({
          id: resourcesTable.id,
          title: resourcesTable.title,
          status: resourcesTable.status,
          createdAt: resourcesTable.createdAt,
          uploaderId: resourcesTable.uploaderId,
        })
        .from(resourcesTable)
        .orderBy(desc(resourcesTable.createdAt))
        .limit(8),
    ]);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const [{ recentUploads }] = await db
      .select({ recentUploads: sql`count(*)` })
      .from(resourcesTable)
      .where(sql`created_at >= ${sevenDaysAgo}`);

    res.json({
      totalUsers: Number(totalUsers),
      totalResources: Number(totalResources),
      totalDownloads: Number(totalDownloads),
      totalColleges: Number(totalColleges),
      totalUniversities: Number(totalUniversities),
      pendingResources: Number(pendingResources),
      pendingReports: Number(pendingReports),
      recentUploads: Number(recentUploads),
      popularSubjects: popularSubjectsRes.map((s) => ({
        subject: s.subject,
        count: Number(s.count),
        downloads: Number(s.downloads),
      })),
      recentActivities,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to get stats" });
  }
});

router.get("/users", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const offset = (page - 1) * limit;

    const [{ count }] = await db.select({ count: sql`count(*)` }).from(usersTable);
    const total = Number(count);
    const users = await db
      .select()
      .from(usersTable)
      .orderBy(desc(usersTable.createdAt))
      .limit(limit)
      .offset(offset);

    const collegeIds = [...new Set(users.map((u) => u.collegeId).filter(Boolean))];
    const colleges =
      collegeIds.length > 0
        ? await db.select({ id: collegesTable.id, name: collegesTable.name }).from(collegesTable).where(inArray(collegesTable.id, collegeIds))
        : [];
    const collegeMap = Object.fromEntries(colleges.map((c) => [c.id, c.name]));

    const result = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      branch: u.branch,
      semester: u.semester,
      collegeId: u.collegeId,
      collegeName: collegeMap[u.collegeId] || null,
      isBlocked: u.isBlocked,
      createdAt: u.createdAt,
    }));

    res.json({
      users: result,
      total,
      page,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to list users" });
  }
});

router.put("/users/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { isBlocked } = req.body;
    const [target] = await db.select({ role: usersTable.role }).from(usersTable).where(eq(usersTable.id, id)).limit(1);
    if (!target) return res.status(404).json({ message: "User not found" });
    if ((target.role === "admin" || target.role === "super_admin") && req.user.role !== "super_admin") {
      return res.status(403).json({ message: "Only Super Admin can block or unblock admins" });
    }
    await db
      .update(usersTable)
      .set({ isBlocked: Boolean(isBlocked) })
      .where(eq(usersTable.id, id));
    res.json({ message: isBlocked ? "User blocked" : "User unblocked" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to update user" });
  }
});

router.put("/users/:id/role", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { role } = req.body || {};
    const validRoles = ["student", "contributor", "admin", "super_admin"];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    if ((role === "admin" || role === "super_admin") && req.user.role !== "super_admin") {
      return res.status(403).json({ message: "Only Super Admin can assign Admin or Super Admin roles" });
    }
    if (id === req.user.id && role !== req.user.role) {
      return res.status(400).json({ message: "You cannot change your own role" });
    }
    await db.update(usersTable).set({ role }).where(eq(usersTable.id, id));
    res.json({ message: `Role updated to ${role}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to update user role" });
  }
});

router.get("/resources", async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const offset = (page - 1) * limit;
    const status = req.query.status;

    let query = db.select().from(resourcesTable);
    let countQuery = db.select({ count: sql`count(*)` }).from(resourcesTable);

    if (status && ["pending", "approved", "rejected"].includes(status)) {
      query = query.where(eq(resourcesTable.status, status));
      countQuery = countQuery.where(eq(resourcesTable.status, status));
    }

    const [{ count }] = await countQuery;
    const resources = await query.orderBy(desc(resourcesTable.createdAt)).limit(limit).offset(offset);

    if (resources.length === 0) {
      return res.json({ resources: [], total: Number(count), page, totalPages: 1 });
    }

    const uploaderIds = [...new Set(resources.map((r) => r.uploaderId))];
    const collegeIds = [...new Set(resources.map((r) => r.collegeId).filter(Boolean))];
    const categoryIds = [...new Set(resources.map((r) => r.categoryId).filter(Boolean))];
    const resourceIds = resources.map((r) => r.id);

    const [users, colleges, categories, allRatings] = await Promise.all([
      db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, uploaderIds)),
      collegeIds.length > 0 ? db.select({ id: collegesTable.id, name: collegesTable.name }).from(collegesTable).where(inArray(collegesTable.id, collegeIds)) : [],
      categoryIds.length > 0 ? db.select({ id: categoriesTable.id, name: categoriesTable.name }).from(categoriesTable).where(inArray(categoriesTable.id, categoryIds)) : [],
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

    const result = resources.map((r) => {
      const ratings = ratingsByResource[r.id] || [];
      const avgRating = ratings.length > 0 ? ratings.reduce((s, rt) => s + rt, 0) / ratings.length : null;
      return {
        ...r,
        uploaderName: userMap[r.uploaderId] || "Unknown",
        collegeName: collegeMap[r.collegeId] || null,
        categoryName: categoryMap[r.categoryId] || null,
        averageRating: avgRating,
        ratingCount: ratings.length,
        isBookmarked: false,
      };
    });

    res.json({
      resources: result,
      total: Number(count),
      page,
      totalPages: Math.max(Math.ceil(Number(count) / limit), 1),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to list resources" });
  }
});

router.put("/resources/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: "Invalid resource ID" });
    const { status, reason } = req.body || {};
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({
        error: "Validation error",
        message: "Status must be approved or rejected",
      });
    }
    const [updated] = await db
      .update(resourcesTable)
      .set({
        status,
        rejectionReason: status === "rejected" ? reason || "Did not meet quality guidelines" : null,
        verifiedBy: req.user.id,
        verifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(resourcesTable.id, id))
      .returning();

    if (!updated) return res.status(404).json({ message: "Resource not found" });

    syncResourceSearchIndex(updated.id).catch(() => {});

    // Notify uploader
    await db
      .insert(notificationsTable)
      .values({
        userId: updated.uploaderId,
        type: "status_update",
        message:
          status === "approved"
            ? `Your upload "${updated.title}" has been approved and published.`
            : `Your upload "${updated.title}" was rejected${reason ? `: ${reason}` : "."}`,
        link: `/resource/${updated.id}`,
      })
      .catch(() => {});

    res.json({ message: `Resource ${status}`, resource: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to update resource status" });
  }
});

router.put("/resources/:id/archive", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: "Invalid resource ID" });
    const isArchived = Boolean(req.body?.isArchived);
    const [updated] = await db
      .update(resourcesTable)
      .set({ isArchived, updatedAt: new Date() })
      .where(eq(resourcesTable.id, id))
      .returning();
    if (!updated) return res.status(404).json({ message: "Resource not found" });
    syncResourceSearchIndex(updated.id).catch(() => {});
    res.json({ message: isArchived ? "Resource archived" : "Resource restored", resource: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/resources/bulk", async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0 || items.length > 50) {
      return res.status(400).json({ message: "Provide between 1 and 50 resource items for bulk upload." });
    }
    const created = [];
    for (const item of items) {
      if (!item.title?.trim() || !item.fileUrl?.trim()) continue;
      const [row] = await db
        .insert(resourcesTable)
        .values({
          title: item.title.trim(),
          description: item.description || null,
          fileName: item.fileName || "document.pdf",
          fileType: item.fileType || "PDF",
          fileSize: Number(item.fileSize) || 1024,
          fileUrl: item.fileUrl.trim(),
          subject: item.subject || null,
          subjectCode: item.subjectCode || null,
          course: item.course || null,
          branch: item.branch || null,
          semester: item.semester ? Number(item.semester) : null,
          universityName: item.universityName || null,
          academicYear: item.academicYear ? Number(item.academicYear) : null,
          examYear: item.examYear ? Number(item.examYear) : null,
          examType: item.examType || null,
          categoryId: item.categoryId ? Number(item.categoryId) : 1,
          collegeId: item.collegeId ? Number(item.collegeId) : null,
          status: "approved",
          verifiedBy: req.user.id,
          verifiedAt: new Date(),
          uploaderId: req.user.id,
        })
        .returning();
      created.push(row);
      syncResourceSearchIndex(row.id).catch(() => {});
    }
    res.status(201).json({ count: created.length, resources: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Bulk upload failed" });
  }
});

// Announcements CRUD
router.get("/announcements", async (req, res) => {
  try {
    const list = await db.select().from(announcementsTable).orderBy(desc(announcementsTable.createdAt));
    res.json(list);
  } catch (err) {
    res.status(500).json({ message: "Failed to list announcements" });
  }
});

router.post("/announcements", async (req, res) => {
  try {
    const { title, message, type } = req.body || {};
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ message: "Title and message are required" });
    }
    const [created] = await db
      .insert(announcementsTable)
      .values({
        title: title.trim(),
        message: message.trim(),
        type: type || "info",
        createdBy: req.user.id,
        isActive: true,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ message: "Failed to create announcement" });
  }
});

router.delete("/announcements/:id", async (req, res) => {
  try {
    await db.delete(announcementsTable).where(eq(announcementsTable.id, Number(req.params.id)));
    res.json({ message: "Announcement deleted" });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete announcement" });
  }
});

export default router;
