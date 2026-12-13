import crypto from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import {
  db,
  pool,
  usersTable,
  collegesTable,
  universitiesTable,
  passwordResetTokensTable,
} from "@workspace/db";
import { eq, and, isNull, gt } from "drizzle-orm";
import { requireAuth } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validate.js";
import { RegisterBody, LoginBody } from "@workspace/api-zod";
import { authLimiter } from "../middleware/rate-limit.js";

const router = Router();

function trimAuthEmail(req, _res, next) {
  if (req.body && typeof req.body.email === "string") {
    req.body.email = req.body.email.trim();
  }
  next();
}

async function invalidateUserSessions(userId, exceptSid = null) {
  try {
    if (exceptSid) {
      await pool.query(
        `DELETE FROM user_sessions WHERE (sess::jsonb ->> 'userId')::int = $1 AND sid <> $2`,
        [Number(userId), exceptSid],
      );
    } else {
      await pool.query(
        `DELETE FROM user_sessions WHERE (sess::jsonb ->> 'userId')::int = $1`,
        [Number(userId)],
      );
    }
  } catch (err) {
    console.error("Session invalidation warning:", err?.message || err);
  }
}

function bindSession(req, user) {
  return new Promise((resolve) => {
    const finish = () => {
      req.session.userId = user.id;
      req.session.userRole = user.role;
      req.session.save((err) => {
        if (err) console.error("Session save error:", err);
        resolve();
      });
    };
    if (typeof req.session?.regenerate === "function") {
      req.session.regenerate((err) => {
        if (err) return finish();
        finish();
      });
    } else {
      finish();
    }
  });
}

export function validatePasswordStrength(password) {
  if (typeof password !== "string" || password.length < 6) {
    return "Password must be at least 6 characters long.";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain at least one letter and one number.";
  }
  return null;
}

async function formatUserResponse(user) {
  let collegeName = null;
  let universityName = null;
  if (user.collegeId) {
    const col = await db
      .select({ name: collegesTable.name, university: collegesTable.university })
      .from(collegesTable)
      .where(eq(collegesTable.id, user.collegeId))
      .limit(1);
    collegeName = col[0]?.name || null;
    universityName = col[0]?.university || null;
  }
  if (!universityName && user.universityId) {
    const univ = await db
      .select({ name: universitiesTable.name })
      .from(universitiesTable)
      .where(eq(universitiesTable.id, user.universityId))
      .limit(1);
    universityName = univ[0]?.name || null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    branch: user.branch,
    semester: user.semester,
    course: user.course || null,
    universityId: user.universityId || null,
    universityName,
    collegeId: user.collegeId,
    collegeName,
    languagePreference: user.languagePreference || "en",
    isBlocked: user.isBlocked,
    createdAt: user.createdAt,
  };
}

router.post("/register", authLimiter, trimAuthEmail, validateRequest({ body: RegisterBody }), async (req, res) => {
  try {
    const { name, email, password, collegeName, branch, semester } = req.body;
    const course = req.body.course || null;
    const universityIdInput = req.body.universityId ? Number(req.body.universityId) : null;
    const normalizedEmail = email.trim().toLowerCase();

    const pwError = validatePasswordStrength(password);
    if (pwError) {
      return res.status(400).json({ error: "Validation error", message: pwError });
    }

    const existing = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, normalizedEmail))
      .limit(1);
    if (existing.length > 0) {
      return res.status(400).json({
        error: "Validation error",
        message: "Email already registered",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    let collegeId = null;
    let resolvedUniversityId = universityIdInput;
    if (collegeName) {
      const existingCollege = await db
        .select()
        .from(collegesTable)
        .where(eq(collegesTable.name, collegeName))
        .limit(1);
      if (existingCollege.length > 0) {
        collegeId = existingCollege[0].id;
        resolvedUniversityId = resolvedUniversityId || existingCollege[0].universityId || null;
      } else {
        const [newCollege] = await db
          .insert(collegesTable)
          .values({ name: collegeName, universityId: resolvedUniversityId })
          .returning();
        collegeId = newCollege.id;
      }
    }

    const [user] = await db
      .insert(usersTable)
      .values({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        branch: branch || null,
        semester: semester ? Number(semester) : null,
        course,
        universityId: resolvedUniversityId,
        collegeId,
      })
      .returning();

    await bindSession(req, user);
    const userPayload = await formatUserResponse(user);
    res.status(201).json({
      user: userPayload,
      message: "Registration successful",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Registration failed" });
  }
});

router.post("/login", authLimiter, trimAuthEmail, validateRequest({ body: LoginBody }), async (req, res) => {
  try {
    const normalizedEmail = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.email, normalizedEmail))
      .limit(1);
    if (!user) {
      return res.status(401).json({
        error: "Invalid credentials",
        message: "Invalid email or password",
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        error: "Blocked",
        message: "Your account has been blocked",
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        error: "Invalid credentials",
        message: "Invalid email or password",
      });
    }

    await bindSession(req, user);
    const userPayload = await formatUserResponse(user);
    res.json({
      user: userPayload,
      message: "Login successful",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Login failed" });
  }
});

router.post("/forgot-password", authLimiter, async (req, res) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!email || !email.includes("@")) {
      return res.status(400).json({ error: "Validation error", message: "Please provide a valid email address." });
    }

    const [user] = await db
      .select({ id: usersTable.id, email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.email, email))
      .limit(1);

    let resetToken = null;
    if (user) {
      resetToken = crypto.randomBytes(24).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(resetToken).digest("hex");
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await db.insert(passwordResetTokensTable).values({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      if (process.env.NODE_ENV !== "production") {
        console.log(`[Password Reset] Token generated for ${user.email}: ${resetToken}`);
      }
    }

    // Generic response to avoid account enumeration; dev preview only when explicitly enabled
    res.json({
      message: "If an account with that email exists, password reset instructions have been issued.",
      ...(process.env.ALLOW_DEV_RESET_PREVIEW === "true" && resetToken ? { resetToken } : {}),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to process forgot password request" });
  }
});

router.post("/reset-password", authLimiter, async (req, res) => {
  try {
    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    const newPassword = req.body?.newPassword;

    if (!token) {
      return res.status(400).json({ error: "Validation error", message: "Reset token is required." });
    }
    const pwError = validatePasswordStrength(newPassword);
    if (pwError) {
      return res.status(400).json({ error: "Validation error", message: pwError });
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const [tokenRow] = await db
      .select()
      .from(passwordResetTokensTable)
      .where(
        and(
          eq(passwordResetTokensTable.tokenHash, tokenHash),
          isNull(passwordResetTokensTable.usedAt),
          gt(passwordResetTokensTable.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (!tokenRow) {
      return res.status(400).json({ error: "Invalid token", message: "Reset token is invalid or has expired." });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, tokenRow.userId));
    await db
      .update(passwordResetTokensTable)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokensTable.id, tokenRow.id));
    await invalidateUserSessions(tokenRow.userId);

    res.json({ message: "Password has been reset successfully. You can now sign in." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to reset password" });
  }
});

router.post("/change-password", requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword) {
      return res.status(400).json({ error: "Validation error", message: "Current password is required." });
    }
    const pwError = validatePasswordStrength(newPassword);
    if (pwError) {
      return res.status(400).json({ error: "Validation error", message: pwError });
    }

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.user.id))
      .limit(1);
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials", message: "Current password is incorrect." });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, req.user.id));
    await invalidateUserSessions(req.user.id, req.sessionID);
    res.json({ message: "Password updated successfully." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to change password" });
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ message: "Logged out successfully" });
  });
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.user.id))
      .limit(1);
    if (!user) {
      return res.status(404).json({ error: "Not found", message: "User not found" });
    }
    res.json(await formatUserResponse(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error", message: "Failed to get user" });
  }
});

export default router;
