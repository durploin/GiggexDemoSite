import { pgTable, text, serial, timestamp, numeric, jsonb, integer, boolean, pgEnum, uuid, date, point, PgArray } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { relations } from 'drizzle-orm';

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
  specialtyFocus: PgArray("specialty_focus", text),
  headOfDepartment: integer("head_of_department").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const hospitalLocations = pgTable("hospital_locations", {
  id: serial("id").primaryKey(),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  locationType: locationTypeEnum("location_type").notNull(),
  address: jsonb("address").$type<{
    street: string,
    city: string,
    state: string,
    zip: string,
    country: string
  }>(),
  geoLocation: point("geo_location"),
  regionId: integer("region_id").references(() => regions.id),
  operatingHours: jsonb("operating_hours").$type<{
    monday: {open: string, close: string},
    tuesday: {open: string, close: string},
    wednesday: {open: string, close: string},
    thursday: {open: string, close: string},
    friday: {open: string, close: string},
    saturday: {open: string, close: string},
    sunday: {open: string, close: string},
  }>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Enhanced job management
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
  frequency: text("frequency"), // weekly, monthly, quarterly
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Single, consolidated jobApplications definition
export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull().references(() => jobListings.id),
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

// Track application state changes
export const applicationStateHistory = pgTable("application_state_history", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id").notNull().references(() => jobApplications.id),
  fromState: integer("from_state").references(() => applicationWorkflowStates.id),
  toState: integer("to_state").references(() => applicationWorkflowStates.id),
  changedAt: timestamp("changed_at").defaultNow().notNull(),
  changedBy: integer("changed_by").references(() => users.id),
  reason: text("reason"),
});

// Application workflow states
export const applicationWorkflowStates = pgTable("application_workflow_states", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  nextStates: PgArray("next_states", text).notNull(),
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

// Interview scheduling
export const interviewSchedules = pgTable("interview_schedules", {
  id: serial("id").primaryKey(),
  applicationId: integer("application_id").notNull().references(() => jobApplications.id),
  scheduledTime: timestamp("scheduled_time").notNull(),
  interviewType: interviewTypeEnum("interview_type").notNull(),
  interviewerId: integer("interviewer_id").references(() => users.id),
  status: text("status").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Add nurse location preferences
export const nurseLocationPreferences = pgTable("nurse_location_preferences", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  preferredRegions: PgArray("preferred_regions", integer).notNull(),
  maxTravelDistance: integer("max_travel_distance"),
  preferredHospitalTypes: PgArray("preferred_hospital_types", text).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Core tables
export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const professions = pgTable("professions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const specialties = pgTable("specialties", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const hospitals = pgTable("hospitals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  specialties: PgArray("specialties", text).notNull().default([]),
  departments: PgArray("departments", text).notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const credentialCategories = pgTable("credential_categories", {
  id: serial("id").primaryKey(),
  name: text("name").unique().notNull(),
  description: text("description"),
  required: boolean("required").default(false),
  displayOrder: integer("display_order").default(0),
  metadata: jsonb("metadata").$type<Record<string, any>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Tables with foreign key references
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").unique().notNull(),
  password: text("password").notNull(),
  email: text("email").notNull().default(''),
  fullName: text("full_name").notNull().default(''),
  role: text("role").notNull().default('nurse'),
  professionId: integer("profession_id").references(() => professions.id),
  yearsOfExperience: integer("years_of_experience").notNull().default(0),
  certifications: PgArray("certifications", text).notNull().default([]),
  hospitalId: integer("hospital_id").references(() => hospitals.id),
  department: text("department").default(''),
  position: text("position").default(''),
  defaultLocation: jsonb("default_location").$type<{lat: number, lng: number}>(),
  defaultLocationName: text("default_location_name"),
  defaultRadius: integer("default_radius").default(50),
  preferredShiftType: text("preferred_shift_type").default('all'),
  preferredCityId: integer("preferred_city_id").references(() => cities.id),
  rememberToken: text("remember_token"),
  lastPasswordChange: timestamp("last_password_change").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  salary: numeric("salary").notNull(),
  duration: text("duration").notNull(),
  specialty: text("specialty").notNull(),
  requirements: text("requirements").notNull(),
  status: text("status").notNull().default('open'),
  shiftType: shiftTypeEnum("shift_type").notNull().default('day'),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  postedBy: integer("posted_by").references(() => users.id),
  postedAt: timestamp("posted_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Update job_listings table with new structure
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

// Add job status history
export const jobStatusHistory = pgTable("job_status_history", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull().references(() => jobListings.id),
  status: text("status").notNull(),
  changedAt: timestamp("changed_at").defaultNow().notNull(),
  changedBy: integer("changed_by").references(() => users.id),
  notes: text("notes"),
});

export const credentials = pgTable("credentials", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  categoryId: integer("category_id").notNull().references(() => credentialCategories.id),
  title: text("title").notNull(),
  description: text("description"),
  status: credentialStatusEnum("status").notNull().default("pending"),
  issuingAuthority: text("issuing_authority"),
  issueDate: timestamp("issue_date"),
  expirationDate: timestamp("expiration_date"),
  identifier: text("identifier"),
  verificationStatus: verificationStatusEnum("verification_status").default("pending"),
  verificationNotes: text("verification_notes"),
  verifiedBy: integer("verified_by").references(() => users.id),
  verifiedAt: timestamp("verified_at"),
  metadata: jsonb("metadata").$type<Record<string, any>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const credentialDocuments = pgTable("credential_documents", {
  id: serial("id").primaryKey(),
  guid: uuid("guid").defaultRandom().notNull(),
  credentialId: integer("credential_id").notNull().references(() => credentials.id),
  documentType: documentTypeEnum("document_type").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  fileSize: integer("file_size").notNull(),
  fileUrl: text("file_url"),
  blobContainer: text("blob_container"),
  blobPath: text("blob_path"),
  uploadedBy: integer("uploaded_by").notNull().references(() => users.id),
  verificationStatus: verificationStatusEnum("verification_status").default("pending"),
  verifiedBy: integer("verified_by").references(() => users.id),
  verifiedAt: timestamp("verified_at"),
  metadata: jsonb("metadata").$type<{
    originalFileName: string;
    uploadDate: string;
    lastVerificationDate?: string;
    verificationNotes?: string;
    documentExpiry?: string;
    issuingAuthority?: string;
    ocrResults?: {
      extractedText: string;
      keyValuePairs: Array<{key: string, value: string}>;
      extractedDates: string[];
      licensesAndCertifications: string[];
      confidence: number;
      processedAt: string;
    };
  }>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Junction tables
export const professionSpecialties = pgTable("profession_specialties", {
  id: serial("id").primaryKey(),
  professionId: integer("profession_id").notNull().references(() => professions.id),
  specialtyId: integer("specialty_id").notNull().references(() => specialties.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const userSpecialties = pgTable("user_specialties", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  specialtyId: integer("specialty_id").notNull().references(() => specialties.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Relations definitions
export const userRelations = relations(users, ({ one, many }) => ({
  hospital: one(hospitals, {
    fields: [users.hospitalId],
    references: [hospitals.id],
  }),
  profession: one(professions, {
    fields: [users.professionId],
    references: [professions.id],
  }),
  specialties: many(userSpecialties),
  jobApplications: many(jobApplications),
  credentials: many(credentials),
  credentialsVerified: many(credentials, {
    relationName: 'verifier',
    fields: [users.id],
    references: [credentials.verifiedBy],
  }),
  documentsUploaded: many(credentialDocuments, {
    relationName: 'uploader',
    fields: [users.id],
    references: [credentialDocuments.uploadedBy],
  }),
  documentsVerified: many(credentialDocuments, {
    relationName: 'verifier',
    fields: [users.id],
    references: [credentialDocuments.verifiedBy],
  }),
  preferredCity: one(cities, {
    fields: [users.preferredCityId],
    references: [cities.id],
  }),
}));

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  hospital: one(hospitals, {
    fields: [jobs.hospitalId],
    references: [hospitals.id],
  }),
  applications: many(jobApplications),
}));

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
  statusHistory: many(jobStatusHistory),
}));

export const hospitalsRelations = relations(hospitals, ({ many }) => ({
  jobs: many(jobs),
  jobListings: many(jobListings),
  staff: many(users),
  departments: many(hospitalDepartments),
  locations: many(hospitalLocations),
}));

export const professionRelations = relations(professions, ({ many }) => ({
  specialties: many(professionSpecialties),
  users: many(users),
}));

export const specialtyRelations = relations(specialties, ({ many }) => ({
  professions: many(professionSpecialties),
  users: many(userSpecialties),
}));

export const professionSpecialtiesRelations = relations(professionSpecialties, ({ one }) => ({
  profession: one(professions, {
    fields: [professionSpecialties.professionId],
    references: [professions.id],
  }),
  specialty: one(specialties, {
    fields: [professionSpecialties.specialtyId],
    references: [specialties.id],
  }),
}));

export const userSpecialtiesRelations = relations(userSpecialties, ({ one }) => ({
  user: one(users, {
    fields: [userSpecialties.userId],
    references: [users.id],
  }),
  specialty: one(specialties, {
    fields: [userSpecialties.specialtyId],
    references: [specialties.id],
  }),
}));

export const jobApplicationsRelations = relations(jobApplications, ({ one }) => ({
  user: one(users, {
    fields: [jobApplications.userId],
    references: [users.id],
  }),
  jobListing: one(jobListings, {
    fields: [jobApplications.jobId],
    references: [jobListings.id],
  }),
  currentState: one(applicationWorkflowStates, {
    fields: [jobApplications.currentState],
    references: [applicationWorkflowStates.id],
  }),
}));

export const credentialRelations = relations(credentials, ({ one, many }) => ({
  category: one(credentialCategories, {
    fields: [credentials.categoryId],
    references: [credentialCategories.id],
  }),
  documents: many(credentialDocuments),
  user: one(users, {
    fields: [credentials.userId],
    references: [users.id],
  }),
  verifier: one(users, {
    fields: [credentials.verifiedBy],
    references: [users.id],
  }),
}));

export const credentialDocumentRelations = relations(credentialDocuments, ({ one }) => ({
  credential: one(credentials, {
    fields: [credentialDocuments.credentialId],
    references: [credentials.id],
  }),
  uploader: one(users, {
    fields: [credentialDocuments.uploadedBy],
    references: [users.id],
  }),
  verifier: one(users, {
    fields: [credentialDocuments.verifiedBy],
    references: [users.id],
  }),
}));

export const regionRelations = relations(regions, ({ one, many }) => ({
  parentRegion: one(regions, {
    fields: [regions.parentRegionId],
    references: [regions.id],
  }),
  childRegions: many(regions),
  hospitalLocations: many(hospitalLocations),
}));

export const hospitalDepartmentRelations = relations(hospitalDepartments, ({ one, many }) => ({
  hospital: one(hospitals, {
    fields: [hospitalDepartments.hospitalId],
    references: [hospitals.id],
  }),
  headOfDepartment: one(users, {
    fields: [hospitalDepartments.headOfDepartment],
    references: [users.id],
  }),
  jobTemplates: many(jobTemplates),
  jobListings: many(jobListings),
}));

export const hospitalLocationRelations = relations(hospitalLocations, ({ one }) => ({
  hospital: one(hospitals, {
    fields: [hospitalLocations.hospitalId],
    references: [hospitals.id],
  }),
  region: one(regions, {
    fields: [hospitalLocations.regionId],
    references: [regions.id],
  }),
}));

export const jobTemplateRelations = relations(jobTemplates, ({ one, many }) => ({
  hospital: one(hospitals, {
    fields: [jobTemplates.hospitalId],
    references: [hospitals.id],
  }),
  department: one(hospitalDepartments, {
    fields: [jobTemplates.departmentId],
    references: [hospitalDepartments.id],
  }),
  jobListings: many(jobListings),
}));

export const applicationWorkflowStatesRelations = relations(applicationWorkflowStates, ({many}) => ({
  applications: many(jobApplications)
}));

export const applicationStateHistoryRelations = relations(applicationStateHistory, ({one}) => ({
  application: one(jobApplications, {
    fields: [applicationStateHistory.applicationId],
    references: [jobApplications.id]
  }),
  fromState: one(applicationWorkflowStates, {
    fields: [applicationStateHistory.fromState],
    references: [applicationWorkflowStates.id]
  }),
  toState: one(applicationWorkflowStates, {
    fields: [applicationStateHistory.toState],
    references: [applicationWorkflowStates.id]
  }),
  changedBy: one(users, {
    fields: [applicationStateHistory.changedBy],
    references: [users.id]
  })
}));

export const interviewSchedulesRelations = relations(interviewSchedules, ({one}) => ({
  application: one(jobApplications, {
    fields: [interviewSchedules.applicationId],
    references: [jobApplications.id]
  }),
  interviewer: one(users, {
    fields: [interviewSchedules.interviewerId],
    references: [users.id]
  })
}));

export const nurseLocationPreferencesRelations = relations(nurseLocationPreferences, ({one}) => ({
  user: one(users, {
    fields: [nurseLocationPreferences.userId],
    references: [users.id]
  })
}));

// Schema validation
export const insertUserSchema = createInsertSchema(users);
export const selectUserSchema = createSelectSchema(users);
export type InsertUser = typeof users.$inferInsert;
export type SelectUser = typeof users.$inferSelect;

export const insertJobSchema = createInsertSchema(jobs);
export const selectJobSchema = createSelectSchema(jobs);
export type InsertJob = typeof jobs.$inferInsert;
export type SelectJob = typeof jobs.$inferSelect;

export const insertHospitalSchema = createInsertSchema(hospitals);
export const selectHospitalSchema = createSelectSchema(hospitals);
export type InsertHospital = typeof hospitals.$inferInsert;
export type SelectHospital = typeof hospitals.$inferSelect;

export const insertProfessionSchema = createInsertSchema(professions);
export const selectProfessionSchema = createSelectSchema(professions);
export type InsertProfession = typeof professions.$inferInsert;
export type SelectProfession = typeof professions.$inferSelect;

export const insertSpecialtySchema = createInsertSchema(specialties);
export const selectSpecialtySchema = createSelectSchema(specialties);
export type InsertSpecialty = typeof specialties.$inferInsert;
export type SelectSpecialty = typeof specialties.$inferSelect;

export const insertCitySchema = createInsertSchema(cities);
export const selectCitySchema = createSelectSchema(cities);
export type InsertCity = typeof cities.$inferInsert;
export type SelectCity = typeof cities.$inferSelect;

export const insertCredentialSchema = createInsertSchema(credentials);
export const selectCredentialSchema = createSelectSchema(credentials);
export type InsertCredential = typeof credentials.$inferInsert;
export type SelectCredential = typeof credentials.$inferSelect;

export const insertCredentialCategorySchema = createInsertSchema(credentialCategories);
export const selectCredentialCategorySchema = createSelectSchema(credentialCategories);
export type InsertCredentialCategory = typeof credentialCategories.$inferInsert;
export type SelectCredentialCategory = typeof credentialCategories.$inferSelect;

export const insertCredentialDocumentSchema = createInsertSchema(credentialDocuments);
export const selectCredentialDocumentSchema = createSelectSchema(credentialDocuments);
export type InsertCredentialDocument = typeof credentialDocuments.$inferInsert;
export type SelectCredentialDocument = typeof credentialDocuments.$inferSelect;

export const insertJobListingSchema = createInsertSchema(jobListings);
export const selectJobListingSchema = createSelectSchema(jobListings);
export type InsertJobListing = typeof jobListings.$inferInsert;
export type SelectJobListing = typeof jobListings.$inferSelect;

export const insertJobApplicationSchema = createInsertSchema(jobApplications);
export const selectJobApplicationSchema = createSelectSchema(jobApplications);
export type InsertJobApplication = typeof jobApplications.$inferInsert;
export type SelectJobApplication = typeof jobApplications.$inferSelect;

export const insertRegionSchema = createInsertSchema(regions);
export const selectRegionSchema = createSelectSchema(regions);
export type InsertRegion = typeof regions.$inferInsert;
export type SelectRegion = typeof regions.$inferSelect;

export const insertHospitalDepartmentSchema = createInsertSchema(hospitalDepartments);
export const selectHospitalDepartmentSchema = createSelectSchema(hospitalDepartments);
export type InsertHospitalDepartment = typeof hospitalDepartments.$inferInsert;
export type SelectHospitalDepartment = typeof hospitalDepartments.$inferSelect;

export const insertHospitalLocationSchema = createInsertSchema(hospitalLocations);
export const selectHospitalLocationSchema = createSelectSchema(hospitalLocations);
export type InsertHospitalLocation = typeof hospitalLocations.$inferInsert;
export type SelectHospitalLocation = typeof hospitalLocations.$inferSelect;

export const insertJobTemplateSchema = createInsertSchema(jobTemplates);
export const selectJobTemplateSchema = createSelectSchema(jobTemplates);
export type InsertJobTemplate = typeof jobTemplates.$inferInsert;
export type SelectJobTemplate = typeof jobTemplates.$inferSelect;

export const insertJobStatusHistorySchema = createInsertSchema(jobStatusHistory);
export const selectJobStatusHistorySchema = createSelectSchema(jobStatusHistory);
export type InsertJobStatusHistory = typeof jobStatusHistory.$inferInsert;
export type SelectJobStatusHistory = typeof jobStatusHistory.$inferSelect;

export const insertApplicationWorkflowStateSchema = createInsertSchema(applicationWorkflowStates);
export const selectApplicationWorkflowStateSchema = createSelectSchema(applicationWorkflowStates);
export type InsertApplicationWorkflowState = typeof applicationWorkflowStates.$inferInsert;
export type SelectApplicationWorkflowState = typeof applicationWorkflowStates.$inferSelect;

export const insertApplicationStateHistorySchema = createInsertSchema(applicationStateHistory);
export const selectApplicationStateHistorySchema = createSelectSchema(applicationStateHistory);
export type InsertApplicationStateHistory = typeof applicationStateHistory.$inferInsert;
export type SelectApplicationStateHistory = typeof applicationStateHistory.$inferSelect;

export const insertInterviewScheduleSchema = createInsertSchema(interviewSchedules);
export const selectInterviewScheduleSchema = createSelectSchema(interviewSchedules);
export type InsertInterviewSchedule = typeof interviewSchedules.$inferInsert;
export type SelectInterviewSchedule = typeof interviewSchedules.$inferSelect;

export const insertNurseLocationPreferenceSchema = createInsertSchema(nurseLocationPreferences);
export const selectNurseLocationPreferenceSchema = createSelectSchema(nurseLocationPreferences);
export type InsertNurseLocationPreference = typeof nurseLocationPreferences.$inferInsert;
export type SelectNurseLocationPreference = typeof nurseLocationPreferences.$inferSelect;