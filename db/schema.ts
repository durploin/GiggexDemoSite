import { pgTable, text, serial, timestamp, numeric, jsonb, integer, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { relations } from "drizzle-orm";

// Define roles enum - added admin role
export const userRoleEnum = pgEnum('user_role', ['nurse', 'admin', 'hospital_admin', 'hospital_recruiter', 'hospital_credentialler']);

// Define shift types enum - matching the values used in seed.ts and UI
export const shiftTypeEnum = pgEnum('shift_type', ['Day', 'Night', 'Evening', 'Rotating', 'all']);

// Define application status enum to match existing data
export const applicationStatusEnum = pgEnum('application_status', [
  'applied',
  'screening',
  'interviewing',
  'offered',
  'accepted',
  'rejected',
  'withdrawn'
]);

// Define contract status enum
export const contractStatusEnum = pgEnum('contract_status', ['draft', 'pending', 'active', 'completed', 'terminated']);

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

export const nurseCredentials = pgTable("nurse_credentials", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  credentialType: text("credential_type").notNull(), // e.g., "RN License", "BLS Certification"
  licenseNumber: text("license_number"),
  state: text("state"),
  expirationDate: timestamp("expiration_date"),
  verificationStatus: text("verification_status").default('pending'),
  verifiedBy: integer("verified_by").references(() => users.id),
  verifiedAt: timestamp("verified_at"),
  documents: jsonb("documents").default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const nurseContracts = pgTable("nurse_contracts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  jobId: integer("job_id").notNull().references(() => jobs.id),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  status: contractStatusEnum("status").notNull().default('draft'),
  hourlyRate: numeric("hourly_rate").notNull(),
  weeklyHours: integer("weekly_hours").notNull(),
  overtimeRate: numeric("overtime_rate"),
  housingStipend: numeric("housing_stipend"),
  travelStipend: numeric("travel_stipend"),
  mealStipend: numeric("meal_stipend"),
  otherBenefits: jsonb("other_benefits").default({}),
  schedule: jsonb("schedule").default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const nurseSchedules = pgTable("nurse_schedules", {
  id: serial("id").primaryKey(),
  contractId: integer("contract_id").notNull().references(() => nurseContracts.id),
  userId: integer("user_id").notNull().references(() => users.id),
  date: timestamp("date").notNull(),
  shiftStart: timestamp("shift_start").notNull(),
  shiftEnd: timestamp("shift_end").notNull(),
  department: text("department").notNull(),
  notes: text("notes"),
  status: text("status").notNull().default('scheduled'), // scheduled, completed, cancelled
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const nurseInvoices = pgTable("nurse_invoices", {
  id: serial("id").primaryKey(),
  contractId: integer("contract_id").notNull().references(() => nurseContracts.id),
  userId: integer("user_id").notNull().references(() => users.id),
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
  regularHours: numeric("regular_hours").notNull(),
  overtimeHours: numeric("overtime_hours").notNull().default('0'),
  regularAmount: numeric("regular_amount").notNull(),
  overtimeAmount: numeric("overtime_amount").notNull().default('0'),
  adjustments: jsonb("adjustments").default([]),
  totalAmount: numeric("total_amount").notNull(),
  status: text("status").notNull().default('draft'),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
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

export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  jobId: integer("job_id").notNull().references(() => jobs.id),
  status: applicationStatusEnum("status").notNull().default('pending'),
  notes: text("notes"),
  resume: jsonb("resume").default({}),
  coverLetter: text("cover_letter"),
  references: jsonb("references").default([]),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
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

// Define all relations
export const usersRelations = relations(users, ({ one, many }) => ({
  hospital: one(hospitals, {
    fields: [users.hospitalId],
    references: [hospitals.id],
  }),
  credentials: many(nurseCredentials),
  contracts: many(nurseContracts),
  jobApplications: many(jobApplications),
  postedJobs: many(jobs, { relationName: "postedJobs" }),
}));

export const nurseCredentialsRelations = relations(nurseCredentials, ({ one }) => ({
  user: one(users, {
    fields: [nurseCredentials.userId],
    references: [users.id],
  }),
  verifiedByUser: one(users, {
    fields: [nurseCredentials.verifiedBy],
    references: [users.id],
  }),
}));

export const nurseContractsRelations = relations(nurseContracts, ({ one, many }) => ({
  user: one(users, {
    fields: [nurseContracts.userId],
    references: [users.id],
  }),
  job: one(jobs, {
    fields: [nurseContracts.jobId],
    references: [jobs.id],
  }),
  hospital: one(hospitals, {
    fields: [nurseContracts.hospitalId],
    references: [hospitals.id],
  }),
  schedules: many(nurseSchedules),
  invoices: many(nurseInvoices),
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
  applications: many(jobApplications),
  contracts: many(nurseContracts),
}));

export const jobApplicationsRelations = relations(jobApplications, ({ one }) => ({
  user: one(users, {
    fields: [jobApplications.userId],
    references: [users.id],
  }),
  job: one(jobs, {
    fields: [jobApplications.jobId],
    references: [jobs.id],
  }),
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

// Create insert and select schemas for all tables
export const insertUserSchema = createInsertSchema(users);
export const selectUserSchema = createSelectSchema(users);
export type InsertUser = typeof users.$inferInsert;
export type SelectUser = typeof users.$inferSelect;

export const insertNurseCredentialSchema = createInsertSchema(nurseCredentials);
export const selectNurseCredentialSchema = createSelectSchema(nurseCredentials);
export type InsertNurseCredential = typeof nurseCredentials.$inferInsert;
export type SelectNurseCredential = typeof nurseCredentials.$inferSelect;

export const insertNurseContractSchema = createInsertSchema(nurseContracts);
export const selectNurseContractSchema = createSelectSchema(nurseContracts);
export type InsertNurseContract = typeof nurseContracts.$inferInsert;
export type SelectNurseContract = typeof nurseContracts.$inferSelect;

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

export const insertCitySchema = createInsertSchema(cities);
export const selectCitySchema = createSelectSchema(cities);
export type InsertCity = typeof cities.$inferInsert;
export type SelectCity = typeof cities.$inferSelect;

export const insertHospitalSchema = createInsertSchema(hospitals);
export const selectHospitalSchema = createSelectSchema(hospitals);
export type InsertHospital = typeof hospitals.$inferInsert;
export type SelectHospital = typeof hospitals.$inferSelect;

export const insertFavoriteJobSchema = createInsertSchema(favoriteJobs);
export const selectFavoriteJobSchema = createSelectSchema(favoriteJobs);
export type InsertFavoriteJob = typeof favoriteJobs.$inferInsert;
export type SelectFavoriteJob = typeof favoriteJobs.$inferSelect;

export const insertNurseScheduleSchema = createInsertSchema(nurseSchedules);
export const selectNurseScheduleSchema = createSelectSchema(nurseSchedules);
export type InsertNurseSchedule = typeof nurseSchedules.$inferInsert;
export type SelectNurseSchedule = typeof nurseSchedules.$inferSelect;

export const insertNurseInvoiceSchema = createInsertSchema(nurseInvoices);
export const selectNurseInvoiceSchema = createSelectSchema(nurseInvoices);
export type InsertNurseInvoice = typeof nurseInvoices.$inferInsert;
export type SelectNurseInvoice = typeof nurseInvoices.$inferSelect;