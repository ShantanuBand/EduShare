import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const collegesTable = pgTable("colleges", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  domain: text("domain"),
  city: text("city"),
  state: text("state"),
  university: text("university"),
  universityId: integer("university_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertCollegeSchema = createInsertSchema(collegesTable).omit({
  id: true,
  createdAt: true,
});
