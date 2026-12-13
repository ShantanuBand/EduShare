import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

export const passwordResetTokensTable = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const downloadHistoryTable = pgTable("download_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  resourceId: integer("resource_id").notNull(),
  downloadedAt: timestamp("downloaded_at").notNull().defaultNow(),
});

export const recentViewsTable = pgTable("recent_views", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  resourceId: integer("resource_id").notNull(),
  viewedAt: timestamp("viewed_at").notNull().defaultNow(),
});

export const searchHistoryTable = pgTable("search_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  query: text("query").notNull(),
  searchedAt: timestamp("searched_at").notNull().defaultNow(),
});

export const bookmarkFoldersTable = pgTable("bookmark_folders", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#539BF5"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const announcementsTable = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type").notNull().default("info"),
  createdBy: integer("created_by").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const examCountdownsTable = pgTable("exam_countdowns", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  subject: text("subject"),
  examDate: timestamp("exam_date").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const syllabusProgressTable = pgTable("syllabus_progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  subjectId: integer("subject_id"),
  subjectName: text("subject_name").notNull(),
  topic: text("topic").notNull(),
  completed: boolean("completed").notNull().default(false),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const pyqQuestionsTable = pgTable("pyq_questions", {
  id: serial("id").primaryKey(),
  resourceId: integer("resource_id").notNull(),
  universityName: text("university_name"),
  branch: text("branch"),
  semester: integer("semester"),
  subjectName: text("subject_name"),
  subjectCode: text("subject_code"),
  examYear: integer("exam_year"),
  unitNumber: integer("unit_number"),
  unitName: text("unit_name"),
  questionText: text("question_text").notNull(),
  marks: integer("marks"),
  normalizedHash: text("normalized_hash").notNull(),
  isAiGenerated: boolean("is_ai_generated").notNull().default(false),
  isVerified: boolean("is_verified").notNull().default(false),
  verifiedBy: integer("verified_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
