import { pgTable, text, serial, timestamp, decimal, jsonb, integer, boolean, pgEnum, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { relations } from 'drizzle-orm';

// Keep existing enum definitions
export const shiftTypeEnum = pgEnum('shift_type', ['day', 'night', 'swing', 'rotating', 'on_call', 'all']);
export const applicationStatusEnum = pgEnum('application_status', [
  'pending', 'reviewing', 'shortlisted', 'interviewing', 'reference_check',
  'offer_pending', 'offered', 'accepted', 'rejected', 'withdrawn', 'expired'
]);
export const credentialStatusEnum = pgEnum('credential_status', ['pending', 'active', 'expired', 'revoked', 'requires_renewal']);
export const verificationStatusEnum = pgEnum('verification_status', ['pending', 'verified', 'rejected', 'requires_additional_info']);
export const documentTypeEnum = pgEnum('document_type', ['license', 'certification', 'education', 'employment', 'health_record', 'reference', 'other', 'cv']);
export const locationTypeEnum = pgEnum('location_type', ['main', 'satellite', 'clinic', 'temporary']);
export const interviewTypeEnum = pgEnum('interview_type', ['phone', 'video', 'in_person', 'group']);
export const contractStatusEnum = pgEnum('contract_status', ['draft', 'active', 'completed', 'terminated', 'suspended']);
export const invoiceStatusEnum = pgEnum('invoice_status', ['draft', 'sent', 'paid', 'overdue', 'cancelled']);

// Table definitions
export const shiftTypes = pgTable("shift_types", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  code: text("code").notNull().unique(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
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
  professionId: integer("profession_id").notNull().references(() => professions.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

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
  defaultLocationName: text("default_location_name"),
  defaultRadius: integer("default_radius").default(50),
  preferred_city_id: integer("preferred_city_id").references(() => cities.id),
  preferredShiftTypeId: integer("preferred_shift_type_id").references(() => shiftTypes.id),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const hospitals = pgTable("hospitals", {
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
});

export const credentialDocuments = pgTable("credential_documents", {
  id: serial("id").primaryKey(),
  credential_id: integer("credential_id").notNull().references(() => credentials.id),
  document_type: documentTypeEnum("document_type").notNull(),
  file_name: text("file_name").notNull(),
  file_url: text("file_url").notNull(),
  mime_type: text("mime_type").notNull(),
  file_size: integer("file_size").notNull(),
  uploaded_by: integer("uploaded_by").notNull().references(() => users.id),
  verification_status: verificationStatusEnum("verification_status").default('pending'),
  verified_by: integer("verified_by").references(() => users.id),
  verified_at: timestamp("verified_at"),
  metadata: jsonb("metadata"),
  guid: uuid("guid").defaultRandom(),
  storage_path: text("storage_path"),
  checksum_md5: text("checksum_md5"),
  blob_container: text("blob_container"),
  blob_path: text("blob_path"),
  version: integer("version").notNull().default(1),
  is_current: boolean("is_current").notNull().default(false),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

export const cityHospitals = pgTable("city_hospitals", {
  id: serial("id").primaryKey(),
  city_id: integer("city_id").references(() => cities.id).notNull(),
  hospital_id: integer("hospital_id").references(() => hospitals.id).notNull(),
  distance: decimal("distance").notNull(),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

export const jobListings = pgTable("job_listings", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  salary: decimal("salary").notNull(),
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

// Add hospital ratings tables
export const hospitalRatings = pgTable("hospital_ratings", {
  id: serial("id").primaryKey(),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  averageRating: decimal("average_rating").notNull(),
  totalReviews: integer("total_reviews").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const hospitalReviews = pgTable("hospital_reviews", {
  id: serial("id").primaryKey(),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  rating: decimal("rating").notNull(),
  reviewText: text("review_text").notNull(),
  providerRole: text("provider_role"),
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Relations definitions
export const jobListingsRelations = relations(jobListings, ({ one }) => ({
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
}));

export const credentialDocumentsRelations = relations(credentialDocuments, ({ one }) => ({
  credential: one(credentials, {
    fields: [credentialDocuments.credential_id],
    references: [credentials.id],
  }),
  uploadedByUser: one(users, {
    fields: [credentialDocuments.uploaded_by],
    references: [users.id],
  }),
}));

export const cityHospitalsRelations = relations(cityHospitals, ({ one }) => ({
  city: one(cities, {
    fields: [cityHospitals.city_id],
    references: [cities.id],
  }),
  hospital: one(hospitals, {
    fields: [cityHospitals.hospital_id],
    references: [hospitals.id],
  }),
}));

export const citiesRelations = relations(cities, ({ many }) => ({
  hospitals: many(cityHospitals),
}));

// Add relations
export const hospitalRatingsRelations = relations(hospitalRatings, ({ one }) => ({
  hospital: one(hospitals, {
    fields: [hospitalRatings.hospitalId],
    references: [hospitals.id],
  }),
}));

export const hospitalReviewsRelations = relations(hospitalReviews, ({ one }) => ({
  hospital: one(hospitals, {
    fields: [hospitalReviews.hospitalId],
    references: [hospitals.id],
  }),
}));

// Update hospital relations to include ratings
export const hospitalsRelations = relations(hospitals, ({ many }) => ({
  cities: many(cityHospitals),
  ratings: many(hospitalRatings),
  reviews: many(hospitalReviews),
}));

export const userApplications = pgTable("user_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  status: applicationStatusEnum("status").notNull().default('pending'),
  coverLetter: text("cover_letter"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  job_listing_id: integer("job_listing_id").notNull().references(() => jobListings.id),
  applicant_id: integer("applicant_id").notNull().references(() => users.id),
  status: text("status").notNull().default('pending'),
  applied_at: timestamp("applied_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
  notes: text("notes"),
  resume_url: text("resume_url"),
  cover_letter_url: text("cover_letter_url")
});

export const userSpecialties = pgTable("user_specialties", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  specialtyId: integer("specialty_id").notNull().references(() => specialties.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const userShiftTypes = pgTable("user_shifttypes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  shiftTypeId: integer("shift_type_id").notNull().references(() => shiftTypes.id),
  isPrimary: boolean("is_primary").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const contracts = pgTable("contracts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  hospitalId: integer("hospital_id").notNull().references(() => hospitals.id),
  jobListingId: integer("job_listing_id").references(() => jobListings.id),
  contractNumber: text("contract_number").notNull().unique(),
  title: text("title").notNull(),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  hourlyRate: decimal("hourly_rate", { precision: 10, scale: 2 }).notNull(),
  hoursPerWeek: integer("hours_per_week").notNull().default(40),
  status: contractStatusEnum("status").notNull().default('draft'),
  contractType: text("contract_type").notNull().default('temporary'),
  terms: text("terms"),
  signedDate: timestamp("signed_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  contractId: integer("contract_id").notNull().references(() => contracts.id),
  userId: integer("user_id").notNull().references(() => users.id),
  invoiceNumber: text("invoice_number").notNull().unique(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  hoursWorked: decimal("hours_worked", { precision: 8, scale: 2 }).notNull(),
  dateFrom: timestamp("date_from").notNull(),
  dateTo: timestamp("date_to").notNull(),
  status: invoiceStatusEnum("status").notNull().default('draft'),
  issuedDate: timestamp("issued_date").defaultNow().notNull(),
  dueDate: timestamp("due_date").notNull(),
  paidDate: timestamp("paid_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Schema validation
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

export const insertUserSchema = createInsertSchema(users);
export const selectUserSchema = createSelectSchema(users);
export type InsertUser = typeof users.$inferInsert;
export type SelectUser = typeof users.$inferSelect;

export const insertContractSchema = createInsertSchema(contracts);
export const selectContractSchema = createSelectSchema(contracts);
export type InsertContract = typeof contracts.$inferInsert;
export type SelectContract = typeof contracts.$inferSelect;

export const insertInvoiceSchema = createInsertSchema(invoices);
export const selectInvoiceSchema = createSelectSchema(invoices);
export type InsertInvoice = typeof invoices.$inferInsert;
export type SelectInvoice = typeof invoices.$inferSelect;