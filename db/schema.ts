import { pgTable, text, serial, timestamp, numeric, jsonb, integer, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { relations } from "drizzle-orm";

// Define roles enum - added admin role
export const userRoleEnum = pgEnum('user_role', ['nurse', 'admin', 'hospital_admin', 'hospital_recruiter', 'hospital_credentialler']);

// Define shift types enum - matching the values used in seed.ts and UI
export const shiftTypeEnum = pgEnum('shift_type', ['Day', 'Night', 'Evening', 'Rotating', 'all']);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").unique().notNull(),
  password: text("password").notNull(),
  email: text("email").notNull().default(''),
  fullName: text("full_name").notNull().default(''),
  role: userRoleEnum("role").notNull().default('nurse'),
  // Nurse-specific fields
  specialties: text("specialties").array().notNull().default([]),
  yearsOfExperience: integer("years_of_experience").notNull().default(0),
  certifications: text("certifications").array().notNull().default([]),
  defaultLocation: jsonb("default_location").$type<{lat: number, lng: number} | null>().default(null),
  defaultLocationName: text("default_location_name").default(''),
  defaultRadius: integer("default_radius").default(50),
  preferredShiftType: shiftTypeEnum("preferred_shift_type").default('Day'),
  // Hospital staff-specific fields
  hospitalId: integer("hospital_id").references(() => hospitals.id),
  department: text("department").default(''),
  position: text("position").default(''),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const hospitals = pgTable("hospitals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  coordinates: jsonb("coordinates").$type<{lat: number, lng: number}>().notNull(),
  specialties: text("specialties").array().notNull().default([]),
  departments: text("departments").array().notNull().default([]),
  credentiallingRequirements: jsonb("credentialling_requirements").default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").unique().notNull(),
  coordinates: jsonb("coordinates").$type<{lat: number, lng: number}>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  description: text("description").notNull(),
  salary: numeric("salary").notNull(),
  duration: text("duration").notNull(),
  specialty: text("specialty").notNull(),
  requirements: text("requirements").notNull(),
  status: text("status").notNull().default('open'),
  shiftType: shiftTypeEnum("shift_type").notNull().default('Day'),
  postedBy: integer("posted_by").references(() => users.id),
  postedAt: timestamp("posted_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const jobApplicationStatuses = pgTable("job_application_statuses", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id").notNull().references(() => jobApplications.id),
  status: text("status").notNull(),
  notes: text("notes"),
  updatedBy: integer("updated_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const favoriteJobs = pgTable("favorite_jobs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  jobId: integer("job_id").notNull().references(() => jobs.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  jobId: integer("job_id").notNull().references(() => jobs.id),
  status: text("status").notNull().default("applied"),
  notes: text("notes"),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  favoriteJobs: many(favoriteJobs),
  jobApplications: many(jobApplications),
  hospital: one(hospitals, {
    fields: [users.hospitalId],
    references: [hospitals.id],
  }),
  postedJobs: many(jobs, { relationName: "postedJobs" }),
}));

export const citiesRelations = relations(cities, ({ many }) => ({
  hospitals: many(hospitals),
}));

export const hospitalsRelations = relations(hospitals, ({ one, many }) => ({
  city: one(cities, {
    fields: [hospitals.cityId],
    references: [cities.id],
  }),
  jobs: many(jobs),
  staff: many(users),
}));

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  hospital: one(hospitals, {
    fields: [jobs.hospitalId],
    references: [hospitals.id],
  }),
  postedBy: one(users, {
    fields: [jobs.postedBy],
    references: [users.id],
    relationName: "postedJobs",
  }),
  favoriteJobs: many(favoriteJobs),
  jobApplications: many(jobApplications),
}));

export const favoriteJobsRelations = relations(favoriteJobs, ({ one }) => ({
  user: one(users, {
    fields: [favoriteJobs.userId],
    references: [users.id],
  }),
  job: one(jobs, {
    fields: [favoriteJobs.jobId],
    references: [jobs.id],
  }),
}));

export const jobApplicationsRelations = relations(jobApplications, ({ one, many }) => ({
  user: one(users, {
    fields: [jobApplications.userId],
    references: [users.id],
  }),
  job: one(jobs, {
    fields: [jobApplications.jobId],
    references: [jobs.id],
  }),
  statuses: many(jobApplicationStatuses),
}));

export const jobApplicationStatusesRelations = relations(jobApplicationStatuses, ({ one }) => ({
  application: one(jobApplications, {
    fields: [jobApplicationStatuses.applicationId],
    references: [jobApplications.id],
  }),
  updatedBy: one(users, {
    fields: [jobApplicationStatuses.updatedBy],
    references: [users.id],
  }),
}));

export const insertUserSchema = createInsertSchema(users);
export const selectUserSchema = createSelectSchema(users);
export type InsertUser = typeof users.$inferInsert;
export type SelectUser = typeof users.$inferSelect;

export const insertCitySchema = createInsertSchema(cities);
export const selectCitySchema = createSelectSchema(cities);
export type InsertCity = typeof cities.$inferInsert;
export type SelectCity = typeof cities.$inferSelect;

export const insertHospitalSchema = createInsertSchema(hospitals);
export const selectHospitalSchema = createSelectSchema(hospitals);
export type InsertHospital = typeof hospitals.$inferInsert;
export type SelectHospital = typeof hospitals.$inferSelect;

export const insertJobSchema = createInsertSchema(jobs);
export const selectJobSchema = createSelectSchema(jobs);
export type InsertJob = typeof jobs.$inferInsert;
export type SelectJob = typeof jobs.$inferSelect;

export const insertJobApplicationSchema = createInsertSchema(jobApplications);
export const selectJobApplicationSchema = createSelectSchema(jobApplications);
export type InsertJobApplication = typeof jobApplications.$inferInsert;
export type SelectJobApplication = typeof jobApplications.$inferSelect;

export const insertJobApplicationStatusSchema = createInsertSchema(jobApplicationStatuses);
export const selectJobApplicationStatusSchema = createSelectSchema(jobApplicationStatuses);
export type InsertJobApplicationStatus = typeof jobApplicationStatuses.$inferInsert;
export type SelectJobApplicationStatus = typeof jobApplicationStatuses.$inferSelect;