import { pgTable, text, serial, timestamp, numeric, jsonb, integer, boolean, pgEnum, uuid, date, point } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { relations } from 'drizzle-orm';
import { eq } from "drizzle-orm";

// Define all enums first
export const shiftTypeEnum = pgEnum('shift_type', ['day', 'night', 'swing', 'rotating', 'on_call', 'all']);
export const applicationStatusEnum = pgEnum('application_status', [
  'pending', 'reviewing', 'shortlisted', 'interviewing', 'reference_check',
  'offer_pending', 'offered', 'accepted', 'rejected', 'withdrawn', 'expired'
]);
export const credentialStatusEnum = pgEnum('credential_status', ['pending', 'active', 'expired', 'revoked', 'requires_renewal']);
export const verificationStatusEnum = pgEnum('verification_status', ['pending', 'verified', 'rejected', 'requires_additional_info']);
export const documentTypeEnum = pgEnum('document_type', ['license', 'certification', 'education', 'employment', 'health_record', 'reference', 'other']);
export const locationTypeEnum = pgEnum('location_type', ['main', 'satellite', 'clinic', 'temporary']);
export const interviewTypeEnum = pgEnum('interview_type', ['phone', 'video', 'in_person', 'group']);

// Define regions table for improved location management
export const regions = pgTable("regions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  boundary: jsonb("boundary").$type<{type: string, coordinates: number[][]}>(),
  parentRegionId: integer("parent_region_id").references(() => regions.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Enhanced hospital structure
export const hospitalDepartments = pgTable("hospital_departments", {
  id: serial("id").primaryKey(),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  name: text("name").notNull(),
  specialtyFocus: text("specialty_focus").array(),
  headOfDepartment: integer("head_of_department").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Core tables
export const hospitals = pgTable("hospitals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  specialties: text("specialties").array().notNull().default([]),
  departments: text("departments").array().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Job template table
export const jobTemplates = pgTable("job_templates", {
  id: serial("id").primaryKey(),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  departmentId: integer("department_id").references(() => hospitalDepartments.id),
  title: text("title").notNull(),
  baseRequirements: jsonb("base_requirements").$type<{
    education: string[],
    certifications: string[],
    experience: number,
    skills: string[]
  }>(),
  recurring: boolean("recurring").default(false),
  frequency: text("frequency"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Job listings table
export const jobListings = pgTable("job_listings", {
  id: serial("id").primaryKey(),
  templateId: integer("template_id").references(() => jobTemplates.id),
  departmentId: integer("department_id").references(() => hospitalDepartments.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  salary: numeric("salary").notNull(),
  duration: text("duration").notNull(),
  specialty: text("specialty").notNull(),
  requirements: text("requirements").notNull(),
  status: text("status").notNull().default('open'),
  shiftType: shiftTypeEnum("shift_type").notNull().default('day'),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  startDate: date("start_date"),
  endDate: date("end_date"),
  postedBy: integer("posted_by").references(() => users.id),
  postedAt: timestamp("posted_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Application workflow states
export const applicationWorkflowStates = pgTable("application_workflow_states", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  nextStates: text("next_states").array().notNull(),
  requiredActions: jsonb("required_actions").$type<{
    documents: string[],
    verifications: string[],
    interviews: string[]
  }>(),
  autoTransitionConditions: jsonb("auto_transition_conditions").$type<{
    timeBasedTransitions: {
      afterDays: number,
      toState: string
    }[],
    eventBasedTransitions: {
      event: string,
      toState: string
    }[]
  }>(),
});

// Single, consolidated jobApplications definition
export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  jobListingId: integer("job_listing_id").notNull().references(() => jobListings.id),
  userId: integer("user_id").notNull().references(() => users.id),
  currentState: integer("current_state").references(() => applicationWorkflowStates.id),
  status: applicationStatusEnum("status").notNull().default('pending'),
  coverLetter: text("cover_letter"),
  notes: text("notes"),
  workflowData: jsonb("workflow_data").$type<{
    interviewSchedules: {
      date: string,
      type: string,
      interviewer: number
    }[],
    documentSubmissions: {
      type: string,
      submitted: boolean,
      verificationStatus: string
    }[],
  }>(),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Application state history
export const applicationStateHistory = pgTable("application_state_history", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id").notNull().references(() => jobApplications.id),
  fromState: integer("from_state").references(() => applicationWorkflowStates.id),
  toState: integer("to_state").references(() => applicationWorkflowStates.id),
  changedAt: timestamp("changed_at").defaultNow().notNull(),
  changedBy: integer("changed_by").references(() => users.id),
  reason: text("reason"),
});

// Relations definitions
export const jobListingsRelations = relations(jobListings, ({ one, many }) => ({
  template: one(jobTemplates, {
    fields: [jobListings.templateId],
    references: [jobTemplates.id],
  }),
  hospital: one(hospitals, {
    fields: [jobListings.hospitalId],
    references: [hospitals.id],
  }),
  department: one(hospitalDepartments, {
    fields: [jobListings.departmentId],
    references: [hospitalDepartments.id],
  }),
  applications: many(jobApplications),
}));

export const jobApplicationsRelations = relations(jobApplications, ({ one }) => ({
  jobListing: one(jobListings, {
    fields: [jobApplications.jobListingId],
    references: [jobListings.id],
  }),
  user: one(users, {
    fields: [jobApplications.userId],
    references: [users.id],
  }),
  currentWorkflowState: one(applicationWorkflowStates, {
    fields: [jobApplications.currentState],
    references: [applicationWorkflowStates.id],
  }),
}));


export const insertJobListingSchema = createInsertSchema(jobListings);
export const selectJobListingSchema = createSelectSchema(jobListings);
export type InsertJobListing = typeof jobListings.$inferInsert;
export type SelectJobListing = typeof jobListings.$inferSelect;

export const insertJobApplicationSchema = createInsertSchema(jobApplications);
export const selectJobApplicationSchema = createSelectSchema(jobApplications);
export type InsertJobApplication = typeof jobApplications.$inferInsert;
export type SelectJobApplication = typeof jobApplications.$inferSelect;

//The rest of the original code is removed because it is not necessary based on the intention.  The edited snippet provides a more concise and focused schema.