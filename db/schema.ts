import { pgTable, text, serial, timestamp, numeric, jsonb, integer, boolean, pgEnum, uuid } from "drizzle-orm/pg-core";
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

// Define core tables first (no foreign key references)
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
  specialties: text("specialties").array().notNull().default([]),
  departments: text("departments").array().notNull().default([]),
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

// Define tables with foreign key references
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

export const jobListings = pgTable("job_listings", {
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

// Update jobApplications table to reference jobListings instead of jobs
export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  jobId: integer("job_id").notNull().references(() => jobListings.id),
  status: applicationStatusEnum("status").notNull().default('pending'),
  coverLetter: text("cover_letter"),
  notes: text("notes"),
  startDate: timestamp("start_date"),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Define junction tables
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


// Define relations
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

// Update jobListingsRelations to include applications
export const jobListingsRelations = relations(jobListings, ({ one, many }) => ({
  hospital: one(hospitals, {
    fields: [jobListings.hospitalId],
    references: [hospitals.id],
  }),
  applications: many(jobApplications, {
    fields: [jobListings.id],
    references: [jobApplications.jobId],
  }),
}));

export const hospitalsRelations = relations(hospitals, ({ many }) => ({
  jobs: many(jobs),
  jobListings: many(jobListings),
  staff: many(users),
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

// Update jobApplicationsRelations
export const jobApplicationsRelations = relations(jobApplications, ({ one }) => ({
  user: one(users, {
    fields: [jobApplications.userId],
    references: [users.id],
  }),
  jobListing: one(jobListings, {
    fields: [jobApplications.jobId],
    references: [jobListings.id],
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

// Schema validation
export const insertUserSchema = createInsertSchema(users);
export const selectUserSchema = createSelectSchema(users);
export type InsertUser = typeof users.$inferInsert;
export type SelectUser = typeof users.$inferSelect;

export const insertJobSchema = createInsertSchema(jobs);
export const selectJobSchema = createSelectSchema(jobs);
export type InsertJob = typeof jobs.$inferInsert;
export type SelectJob = typeof jobs.$inferSelect;

export const insertJobApplicationSchema = createInsertSchema(jobApplications);
export const selectJobApplicationSchema = createSelectSchema(jobApplications);
export type InsertJobApplication = typeof jobApplications.$inferInsert;
export type SelectJobApplication = typeof jobApplications.$inferSelect;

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