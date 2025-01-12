import { pgTable, text, serial, timestamp, numeric, jsonb, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { relations } from 'drizzle-orm';

// Define enums
export const shiftTypeEnum = pgEnum('shift_type', ['day', 'night', 'swing', 'rotating', 'on_call', 'all']);
export const applicationStatusEnum = pgEnum('application_status', [
  'pending', 'reviewing', 'shortlisted', 'interviewing', 'reference_check',
  'offer_pending', 'offered', 'accepted', 'rejected', 'withdrawn', 'expired'
]);

// Professions table
export const professions = pgTable("professions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Specialties table
export const specialties = pgTable("specialties", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  professionId: integer("profession_id").notNull().references(() => professions.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Users table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").unique().notNull(),
  password: text("password").notNull(),
  email: text("email").notNull().default(''),
  fullName: text("full_name").notNull().default(''),
  role: text("role").notNull().default('nurse'),
  specialties: text("specialties").array().notNull().default([]),
  yearsOfExperience: integer("years_of_experience").notNull().default(0),
  certifications: text("certifications").array().notNull().default([]),
  department: text("department").default(''),
  position: text("position").default(''),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  defaultLocation: jsonb("default_location"),
  defaultLocationName: text("default_location_name"),
  defaultRadius: integer("default_radius").default(50),
  preferredShiftType: text("preferred_shift_type").default('all'),
});

// Hospitals table
export const hospitals = pgTable("hospitals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  specialties: text("specialties").array().notNull().default([]),
  departments: text("departments").array().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Job listings table - kept exactly as in backup
export const jobListings = pgTable("job_listings", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  description: text("description").notNull(),
  salary: numeric("salary").notNull(),
  duration: text("duration").notNull(),
  specialty_id: integer("specialty_id").references(() => specialties.id),
  requirements: text("requirements").notNull(),
  status: text("status").notNull().default('open'),
  shiftType: shiftTypeEnum("shift_type").notNull().default('day'),
  postedBy: integer("posted_by").references(() => users.id),
  postedAt: timestamp("posted_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// User applications table
export const userApplications = pgTable("user_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  status: applicationStatusEnum("status").notNull().default('pending'),
  coverLetter: text("cover_letter"),
  preferredStartDate: timestamp("preferred_start_date"),
  yearsOfExperience: integer("years_of_experience"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Job applications table
export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  userApplicationId: integer("user_application_id").notNull().references(() => userApplications.id),
  jobId: integer("job_id").notNull().references(() => jobListings.id),
  status: applicationStatusEnum("status").notNull().default('pending'),
  notes: text("notes"),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Relations
export const professionsRelations = relations(professions, ({ many }) => ({
  specialties: many(specialties),
}));

export const specialtiesRelations = relations(specialties, ({ one }) => ({
  profession: one(professions, {
    fields: [specialties.professionId],
    references: [professions.id],
  }),
}));

export const hospitalsRelations = relations(hospitals, ({ many }) => ({
  jobListings: many(jobListings),
}));

export const jobListingsRelations = relations(jobListings, ({ one, many }) => ({
  hospital: one(hospitals, {
    fields: [jobListings.hospitalId],
    references: [hospitals.id],
  }),
  specialty: one(specialties, {
    fields: [jobListings.specialty_id],
    references: [specialties.id],
  }),
  jobApplications: many(jobApplications),
}));

export const userApplicationsRelations = relations(userApplications, ({ one, many }) => ({
  user: one(users, {
    fields: [userApplications.userId],
    references: [users.id],
  }),
  jobApplications: many(jobApplications),
}));

export const jobApplicationsRelations = relations(jobApplications, ({ one }) => ({
  userApplication: one(userApplications, {
    fields: [jobApplications.userApplicationId],
    references: [userApplications.id],
  }),
  jobListing: one(jobListings, {
    fields: [jobApplications.jobId],
    references: [jobListings.id],
  }),
}));

// Schema validation
export const insertUserSchema = createInsertSchema(users);
export const selectUserSchema = createSelectSchema(users);
export type InsertUser = typeof users.$inferInsert;
export type SelectUser = typeof users.$inferSelect;

export const insertJobListingSchema = createInsertSchema(jobListings);
export const selectJobListingSchema = createSelectSchema(jobListings);
export type InsertJobListing = typeof jobListings.$inferInsert;
export type SelectJobListing = typeof jobListings.$inferSelect;

export const insertUserApplicationSchema = createInsertSchema(userApplications);
export const selectUserApplicationSchema = createSelectSchema(userApplications);
export type InsertUserApplication = typeof userApplications.$inferInsert;
export type SelectUserApplication = typeof userApplications.$inferSelect;

export const insertJobApplicationSchema = createInsertSchema(jobApplications);
export const selectJobApplicationSchema = createSelectSchema(jobApplications);
export type InsertJobApplication = typeof jobApplications.$inferInsert;
export type SelectJobApplication = typeof jobApplications.$inferSelect;