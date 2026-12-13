import { Router } from "express";
import { db, usersTable, resourcesTable, collegesTable, likesTable } from "@workspace/db";
import { eq, sql, desc } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validate.js";
import { UpdateUserProfileBody, GetUserResourcesParams, GetUserProfilePublicParams } from "@workspace/api-zod";

const router = Router();

router.get("/profile", requireAuth, async (req, res) => {
  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.user.id))
      .limit(1);
    if (!user) {
      return res.status(404).json({ error: "Not found", message: "User not found" });
    }

    let collegeName = null;
    if (user.collegeId) {
      const col = await db
        .select({ name: collegesTable.name })
        .from(collegesTable)
        .where(eq(collegesTable.id, user.collegeId))
        .limit(1);
      collegeName = col[0]?.name || null;
    }

    const [{ count: uploadCount }] = await db
      .select({ count: sql`count(*)` })
      .from(resourcesTable)
      .where(eq(resourcesTable.uploaderId, user.id));
    const [{ total: downloadCount }] = await db
      .select({ total: sql`coalesce(sum(download_count), 0)` })
      .from(resourcesTable)
      .where(eq(resourcesTable.uploaderId, user.id));

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      branch: user.branch,
      semester: user.semester,
      course: user.course || null,
      universityId: user.universityId || null,
      collegeId: user.collegeId,
      collegeName,
      bio: user.bio || null,
      languagePreference: user.languagePreference || "en",
      uploadCount: Number(uploadCount),
      downloadCount: Number(downloadCount),
      createdAt: user.createdAt,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to get profile" });
  }
});

router.put("/profile", requireAuth, validateRequest({ body: UpdateUserProfileBody }), async (req, res) => {
  try {
    const { name, branch, semester, collegeId } = req.body;
    const [user] = await db
      .update(usersTable)
      .set({
        name: name || undefined,
        branch: branch ?? undefined,
        semester: semester != null ? Number(semester) : undefined,
        collegeId: collegeId != null ? Number(collegeId) : undefined,
        course: req.body.course !== undefined ? req.body.course : undefined,
        universityId: req.body.universityId !== undefined ? (req.body.universityId ? Number(req.body.universityId) : null) : undefined,
        bio: req.body.bio !== undefined ? req.body.bio : undefined,
        languagePreference: ["en", "mr"].includes(req.body.languagePreference) ? req.body.languagePreference : undefined,
      })
      .where(eq(usersTable.id, req.user.id))
      .returning();

    let collegeName = null;
    if (user.collegeId) {
      const col = await db
        .select({ name: collegesTable.name })
        .from(collegesTable)
        .where(eq(collegesTable.id, user.collegeId))
        .limit(1);
      collegeName = col[0]?.name || null;
    }

    const [{ count: uploadCount }] = await db
      .select({ count: sql`count(*)` })
      .from(resourcesTable)
      .where(eq(resourcesTable.uploaderId, user.id));
    const [{ total: downloadCount }] = await db
      .select({ total: sql`coalesce(sum(download_count), 0)` })
      .from(resourcesTable)
      .where(eq(resourcesTable.uploaderId, user.id));

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      branch: user.branch,
      semester: user.semester,
      course: user.course || null,
      universityId: user.universityId || null,
      collegeId: user.collegeId,
      collegeName,
      bio: user.bio || null,
      languagePreference: user.languagePreference || "en",
      uploadCount: Number(uploadCount),
      downloadCount: Number(downloadCount),
      createdAt: user.createdAt,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to update profile" });
  }
});

router.get("/:id/resources", validateRequest({ params: GetUserResourcesParams }), async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const isSelfOrAdmin =
      req.session?.userId === userId ||
      req.session?.userRole === "admin" ||
      req.session?.userRole === "super_admin";

    const resources = await db
      .select()
      .from(resourcesTable)
      .where(eq(resourcesTable.uploaderId, userId))
      .orderBy(desc(resourcesTable.createdAt));

    const visible = isSelfOrAdmin
      ? resources
      : resources.filter((r) => r.status === "approved" && !r.isArchived);

    const [uploader] = await db
      .select({ name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    res.json(
      visible.map((r) => ({
        ...r,
        uploaderName: uploader?.name || "Unknown",
        collegeName: null,
        categoryName: null,
        averageRating: null,
        ratingCount: 0,
        isBookmarked: false,
      })),
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to get user resources" });
  }
});

router.get("/:id/profile", validateRequest({ params: GetUserProfilePublicParams }), async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) return res.status(404).json({ message: "User not found" });

    let collegeName = null;
    let universityName = null;
    if (user.collegeId) {
      const [college] = await db
        .select()
        .from(collegesTable)
        .where(eq(collegesTable.id, user.collegeId))
        .limit(1);
      if (college) {
        collegeName = college.name;
        universityName = college.university;
      }
    }

    const [{ uploadCount }] = await db
      .select({ uploadCount: sql`count(*)` })
      .from(resourcesTable)
      .where(eq(resourcesTable.uploaderId, userId));

    const [{ likesReceived }] = await db
      .select({ likesReceived: sql`count(*)` })
      .from(likesTable)
      .leftJoin(resourcesTable, eq(likesTable.resourceId, resourcesTable.id))
      .where(eq(resourcesTable.uploaderId, userId));

    res.json({
      id: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl || null,
      bio: user.bio || null,
      collegeName,
      university: universityName,
      branch: user.branch || null,
      semester: user.semester || null,
      uploadedMaterials: Number(uploadCount),
      likesReceived: Number(likesReceived),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
