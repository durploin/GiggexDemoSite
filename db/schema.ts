import { pgTable, text, serial, timestamp, numeric, jsonb, integer, boolean, pgEnum, uuid, date } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { relations } from 'drizzle-orm';

// Keep existing enum definitions
const shiftTypeEnum = pgEnum('shift_type', ['day', 'night', 'swing', 'rotating', 'on_call', 'all']);
const applicationStatusEnum = pgEnum('application_status', [
  'pending', 'reviewing', 'shortlisted', 'interviewing', 'reference_check',
  'offer_pending', 'offered', 'accepted', 'rejected', 'withdrawn', 'expired'
]);
const credentialStatusEnum = pgEnum('credential_status', ['pending', 'active', 'expired', 'revoked', 'requires_renewal']);
const verificationStatusEnum = pgEnum('verification_status', ['pending', 'verified', 'rejected', 'requires_additional_info']);
const documentTypeEnum = pgEnum('document_type', ['license', 'certification', 'education', 'employment', 'health_record', 'reference', 'other']);
const locationTypeEnum = pgEnum('location_type', ['main', 'satellite', 'clinic', 'temporary']);
const interviewTypeEnum = pgEnum('interview_type', ['phone', 'video', 'in_person', 'group']);

// Keep all existing table definitions as is
const shiftTypes = pgTable("shift_types", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  code: text("code").notNull().unique(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

const professions = pgTable("professions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

const specialties = pgTable("specialties", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  professionId: integer("profession_id").notNull().references(() => professions.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

const users = pgTable("users", {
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
  defaultLocationName: text("default_location_name"),
  defaultRadius: integer("default_radius").default(50),
  preferred_city_id: integer("preferred_city_id").references(() => cities.id),
  preferredShiftTypeId: integer("preferred_shift_type_id").references(() => shiftTypes.id),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

const hospitals = pgTable("hospitals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  specialties: text("specialties").array().notNull().default([]),
  departments: text("departments").array().notNull().default([]),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

// Credential-related tables
export const credentialCategories = pgTable("credential_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  required: boolean("required").default(false),
  displayOrder: integer("display_order").default(0),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Enhanced credentials table with version tracking
export const credentials = pgTable("credentials", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  categoryId: integer("category_id").notNull().references(() => credentialCategories.id),
  title: text("title").notNull(),
  description: text("description"),
  status: credentialStatusEnum("status").notNull().default('pending'),
  issuingAuthority: text("issuing_authority"),
  issueDate: timestamp("issue_date"),
  expirationDate: timestamp("expiration_date"),
  identifier: text("identifier"),
  verificationStatus: verificationStatusEnum("verification_status").default('pending'),
  verificationNotes: text("verification_notes"),
  verifiedBy: integer("verified_by").references(() => users.id),
  verifiedAt: timestamp("verified_at"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  isActive: boolean("is_active").notNull().default(true),
  replacedById: integer("replaced_by_id").references(() => credentials.id),
  replacedAt: timestamp("replaced_at"),
});

// Enhanced credential documents table
export const credentialDocuments = pgTable("credential_documents", {
  id: serial("id").primaryKey(),
  credentialId: integer("credential_id").notNull().references(() => credentials.id),
  documentType: documentTypeEnum("document_type").notNull(),
  fileName: text("file_name").notNull(),
  fileUrl: text("file_url").notNull(),
  mimeType: text("mime_type").notNull(),
  fileSize: integer("file_size").notNull(),
  uploadedBy: integer("uploaded_by").notNull().references(() => users.id),
  verificationStatus: verificationStatusEnum("verification_status").default('pending'),
  verifiedBy: integer("verified_by").references(() => users.id),
  verifiedAt: timestamp("verified_at"),
  metadata: jsonb("metadata"),
  guid: uuid("guid").notNull().defaultRandom(),
  storagePath: text("storage_path"),
  checksumMd5: text("checksum_md5"),
  blobUrl: text("blob_url"),
  blobContainer: text("blob_container"),
  blobPath: text("blob_path"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

const cityHospitals = pgTable("city_hospitals", {
  id: serial("id").primaryKey(),
  city_id: integer("city_id").references(() => cities.id).notNull(),
  hospital_id: integer("hospital_id").references(() => hospitals.id).notNull(),
  distance: numeric("distance").notNull(),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

const jobListings = pgTable("jobs", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  salary: numeric("salary").notNull(),
  duration: text("duration").notNull(),
  requirements: text("requirements").notNull(),
  status: text("status").notNull().default('open'),
  shift_type_id: integer("shift_type_id").notNull().references(() => shiftTypes.id),
  specialty: text("specialty").notNull(),
  hospital_id: integer("hospital_id").notNull().references(() => hospitals.id),
  posted_by: integer("posted_by").references(() => users.id),
  posted_at: timestamp("posted_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

const userApplications = pgTable("user_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  status: applicationStatusEnum("status").notNull().default('pending'),
  coverLetter: text("cover_letter"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  userApplicationId: integer("user_application_id").notNull().references(() => userApplications.id),
  jobId: integer("job_id").notNull().references(() => jobListings.id),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

const userSpecialties = pgTable("user_specialties", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  specialtyId: integer("specialty_id").notNull().references(() => specialties.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

const userShiftTypes = pgTable("user_shifttypes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  shiftTypeId: integer("shift_type_id").notNull().references(() => shiftTypes.id),
  isPrimary: boolean("is_primary").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Relations definitions
const jobListingsRelations = relations(jobListings, ({ one }) => ({
  hospital: one(hospitals, {
    fields: [jobListings.hospital_id],
    references: [hospitals.id],
  }),
  shiftType: one(shiftTypes, {
    fields: [jobListings.shift_type_id],
    references: [shiftTypes.id],
  }),
}));

export const credentialsRelations = relations(credentials, ({ one, many }) => ({
  user: one(users, {
    fields: [credentials.userId],
    references: [users.id],
  }),
  category: one(credentialCategories, {
    fields: [credentials.categoryId],
    references: [credentialCategories.id],
  }),
  documents: many(credentialDocuments),
  replacedBy: one(credentials, {
    fields: [credentials.replacedById],
    references: [credentials.id],
  }),
}));

export const credentialDocumentsRelations = relations(credentialDocuments, ({ one }) => ({
  credential: one(credentials, {
    fields: [credentialDocuments.credentialId],
    references: [credentials.id],
  }),
  uploadedByUser: one(users, {
    fields: [credentialDocuments.uploadedBy],
    references: [users.id],
  }),
}));

const cityHospitalsRelations = relations(cityHospitals, ({ one }) => ({
  city: one(cities, {
    fields: [cityHospitals.city_id],
    references: [cities.id],
  }),
  hospital: one(hospitals, {
    fields: [cityHospitals.hospital_id],
    references: [hospitals.id],
  }),
}));

const citiesRelations = relations(cities, ({ many }) => ({
  hospitals: many(cityHospitals),
}));

const hospitalsRelations = relations(hospitals, ({ many }) => ({
  cities: many(cityHospitals),
}));

// Schema validation for credentials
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

// User schema exports
export const insertUserSchema = createInsertSchema(users);
export const selectUserSchema = createSelectSchema(users);
export type InsertUser = typeof users.$inferInsert;
export type SelectUser = typeof users.$inferSelect;

// Export everything in a single statement
export {
  // Tables
  shiftTypes,
  cities,
  professions,
  specialties,
  users,
  hospitals,
  credentialCategories,
  credentials,
  credentialDocuments,
  jobListings,
  userApplications,
  jobApplications,
  userShiftTypes,
  cityHospitals,
  userSpecialties,

  // Relations
  jobListingsRelations,
  credentialsRelations,
  credentialDocumentsRelations,
  cityHospitalsRelations,
  citiesRelations,
  hospitalsRelations,

  // Enums
  shiftTypeEnum,
  applicationStatusEnum,
  credentialStatusEnum,
  verificationStatusEnum,
  documentTypeEnum,
  locationTypeEnum,
  interviewTypeEnum,

  // Schemas and Types
  insertUserSchema,
  selectUserSchema,
  InsertUser,
  SelectUser,
  insertCredentialCategorySchema,
  selectCredentialCategorySchema,
  InsertCredentialCategory,
  SelectCredentialCategory,
  insertCredentialSchema,
  selectCredentialSchema,
  InsertCredential,
  SelectCredential,
  insertCredentialDocumentSchema,
  selectCredentialDocumentSchema,
  InsertCredentialDocument,
  SelectCredentialDocument,
};