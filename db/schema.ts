import { pgTable, text, serial, timestamp, numeric, jsonb, integer, boolean, pgEnum, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { relations } from 'drizzle-orm';

// Keep existing enums unchanged
export const shiftTypeEnum = pgEnum('shift_type', ['day', 'night', 'swing', 'rotating', 'on_call', 'all']);
export const credentialStatusEnum = pgEnum('credential_status', ['pending', 'active', 'expired', 'revoked', 'requires_renewal']);
export const verificationStatusEnum = pgEnum('verification_status', ['pending', 'verified', 'rejected', 'requires_additional_info']);
export const documentTypeEnum = pgEnum('document_type', ['license', 'certification', 'education', 'employment', 'health_record', 'reference', 'other']);

// New tables for professions and specialties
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

export const professionSpecialties = pgTable("profession_specialties", {
  id: serial("id").primaryKey(),
  professionId: integer("profession_id").notNull().references(() => professions.id),
  specialtyId: integer("specialty_id").notNull().references(() => specialties.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Users table - removed specialty arrays since we use user_specialties table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").unique().notNull(),
  password: text("password").notNull(),
  email: text("email").notNull().default(''),
  fullName: text("full_name").notNull().default(''),
  role: text("role").notNull().default('nurse'),
  professionId: integer("profession_id").references(() => professions.id),
  yearsOfExperience: integer("years_of_experience").notNull().default(0),
  certifications: text("certifications").array().notNull().default([]),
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

// New junction table for user specialties
export const userSpecialties = pgTable("user_specialties", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  specialtyId: integer("specialty_id").notNull().references(() => specialties.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Add new relations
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

// Consolidated userRelations - single definition with all relations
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
  preferredCity: one(cities, {
    fields: [users.preferredCityId],
    references: [cities.id],
  }),
  uploadedDocuments: many(credentialDocuments, { relationName: "uploader" }),
  verifiedDocuments: many(credentialDocuments, { relationName: "verifier" }),
  verifiedCredentials: many(credentials, { relationName: "verifier" })
}));

// Keep all existing tables and schemas below this line unchanged
export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const hospitals = pgTable("hospitals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  specialties: text("specialties").array().notNull().default([]),
  departments: text("departments").array().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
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

export const cityJobs = pgTable("city_jobs", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  jobId: integer("job_id").notNull().references(() => jobs.id),
  distance: numeric("distance").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const hospitalJobs = pgTable("hospital_jobs", {
  id: serial("id").primaryKey(),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  jobId: integer("job_id").notNull().references(() => jobs.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const cityHospitals = pgTable("city_hospitals", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  distance: numeric("distance").notNull(),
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

export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  jobId: integer("job_id").notNull().references(() => jobs.id),
  status: text("status").notNull().default('applied'),
  notes: text("notes"),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  hospital: one(hospitals, {
    fields: [jobs.hospitalId],
    references: [hospitals.id],
  }),
  applications: many(jobApplications)
}));

export const hospitalsRelations = relations(hospitals, ({ many }) => ({
  jobs: many(jobs),
  cities: many(cityHospitals),
  staff: many(users)
}));

export const cityHospitalsRelations = relations(cityHospitals, ({ one }) => ({
  city: one(cities, {
    fields: [cityHospitals.cityId],
    references: [cities.id],
  }),
  hospital: one(hospitals, {
    fields: [cityHospitals.hospitalId],
    references: [hospitals.id],
  }),
}));

export const hospitalJobsRelations = relations(hospitalJobs, ({ one }) => ({
  hospital: one(hospitals, {
    fields: [hospitalJobs.hospitalId],
    references: [hospitals.id],
  }),
  job: one(jobs, {
    fields: [hospitalJobs.jobId],
    references: [jobs.id],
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


export const citiesRelations = relations(cities, ({ many }) => ({
  hospitals: many(cityHospitals),
  users: many(users, { relationName: "preferredCity" }),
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

export const insertUserSchema = createInsertSchema(users);
export const selectUserSchema = createSelectSchema(users);
export type InsertUser = typeof users.$inferInsert;
export type SelectUser = typeof users.$inferSelect;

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

export const insertCredentialCategorySchema = createInsertSchema(credentialCategories);
export const selectCredentialCategorySchema = createSelectSchema(credentialCategories);
export type InsertCredentialCategory = typeof credentialCategories.$inferInsert;
export type SelectCredentialCategory = typeof credentialCategories.$inferSelect;

export const insertCredentialSchema = createInsertSchema(credentials);
export const selectCredentialSchema = createSelectSchema(credentials);
export type InsertCredential = typeof credentials.$inferInsert;
export type SelectCredential = typeof credentials.$inferSelect;

export const insertCredentialDocumentSchema = createInsertSchema(credentialDocuments);
export const selectCredentialDocumentSchema = createSelectSchema(credentialDocuments);
export type InsertCredentialDocument = typeof credentialDocuments.$inferInsert;
export type SelectCredentialDocument = typeof credentialDocuments.$inferSelect;

export const insertCitySchema = createInsertSchema(cities);
export const selectCitySchema = createSelectSchema(cities);
export type InsertCity = typeof cities.$inferInsert;
export type SelectCity = typeof cities.$inferSelect;

export const insertCityHospitalSchema = createInsertSchema(cityHospitals);
export const selectCityHospitalSchema = createSelectSchema(cityHospitals);
export type InsertCityHospital = typeof cityHospitals.$inferInsert;
export type SelectCityHospital = typeof cityHospitals.$inferSelect;

export const insertHospitalJobSchema = createInsertSchema(hospitalJobs);
export const selectHospitalJobSchema = createSelectSchema(hospitalJobs);
export type InsertHospitalJob = typeof hospitalJobs.$inferInsert;
export type SelectHospitalJob = typeof hospitalJobs.$inferSelect;