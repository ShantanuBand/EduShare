import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const roleEnum = pgEnum("role", [
  "student",
  "contributor",
  "admin",
  "super_admin",
]);

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("student"),
  branch: text("branch"),
  semester: integer("semester"),
  course: text("course"),
  universityId: integer("university_id"),
  collegeId: integer("college_id"),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  languagePreference: text("language_preference").notNull().default("en"),
  aiPersonalizationEnabled: boolean("ai_personalization_enabled").notNull().default(true),
  isBlocked: boolean("is_blocked").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({
  id: true,
  createdAt: true,
});
