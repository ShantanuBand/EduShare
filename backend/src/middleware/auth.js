import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

async function resolveSessionUser(req) {
  if (!req.session?.userId) return null;
  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      role: usersTable.role,
      branch: usersTable.branch,
      semester: usersTable.semester,
      course: usersTable.course,
      universityId: usersTable.universityId,
      collegeId: usersTable.collegeId,
      isBlocked: usersTable.isBlocked,
    })
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId))
    .limit(1);
  return user || null;
}

export async function requireAuth(req, res, next) {
  try {
    if (!req.session?.userId) {
      res.status(401).json({ error: "Unauthorized", message: "Please log in" });
      return;
    }
    const user = await resolveSessionUser(req);
    if (!user) {
      req.session.destroy(() => {});
      res.status(401).json({ error: "Unauthorized", message: "Session expired" });
      return;
    }
    if (user.isBlocked) {
      req.session.destroy(() => {});
      res.status(403).json({ error: "Blocked", message: "Your account has been blocked" });
      return;
    }
    req.user = user;
    req.session.userRole = user.role;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRoles(...allowedRoles) {
  return async (req, res, next) => {
    await requireAuth(req, res, () => {
      if (!allowedRoles.includes(req.user.role)) {
        res.status(403).json({ error: "Forbidden", message: "Insufficient permissions" });
        return;
      }
      next();
    });
  };
}

export const requireContributor = requireRoles("contributor", "admin", "super_admin");
export const requireAdmin = requireRoles("admin", "super_admin");
export const requireSuperAdmin = requireRoles("super_admin");
