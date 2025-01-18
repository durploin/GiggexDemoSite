import { pgTable, text, serial, timestamp, numeric, jsonb, integer, boolean, pgEnum, uuid, date } from "drizzle-orm/pg-core";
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

// Define shift types table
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

// Cities table - define it first since other tables might reference it
export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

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

// Users table with restored preferredShiftTypeId and added preferred_city_id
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

// Hospitals table with correct column structure
export const hospitals = pgTable("hospitals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: jsonb("location").$type<{lat: number, lng: number}>().notNull(),
  specialties: text("specialties").array().notNull().default([]),
  departments: text("departments").array().notNull().default([]),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

// Add city_hospitals table after cities and hospitals tables
export const cityHospitals = pgTable("city_hospitals", {
  id: serial("id").primaryKey(),
  city_id: integer("city_id").references(() => cities.id).notNull(),
  hospital_id: integer("hospital_id").references(() => hospitals.id).notNull(),
  distance: numeric("distance").notNull(),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

// Job listings table
export const jobListings = pgTable("jobs", {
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

// User applications table
export const userApplications = pgTable("user_applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  status: applicationStatusEnum("status").notNull().default('pending'),
  coverLetter: text("cover_letter"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Job applications table
export const jobApplications = pgTable("job_applications", {
  id: serial("id").primaryKey(),
  userApplicationId: integer("user_application_id").notNull().references(() => userApplications.id),
  jobId: integer("job_id").notNull().references(() => jobListings.id),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// User specialties junction table
export const userSpecialties = pgTable("user_specialties", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  specialtyId: integer("specialty_id").notNull().references(() => specialties.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Add user_shifttypes table after the shiftTypes table
export const userShiftTypes = pgTable("user_shifttypes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  shiftTypeId: integer("shift_type_id").notNull().references(() => shiftTypes.id),
  isPrimary: boolean("is_primary").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Relations definitions
export const jobListingsRelations = relations(jobListings, ({ one }) => ({
  hospital: one(hospitals, {
    fields: [jobListings.hospital_id],
    references: [hospitals.id],
  }),
  specialty: one(specialties, {
    fields: [jobListings.specialty],
    references: [specialties.id],
  }),
  shiftType: one(shiftTypes, {
    fields: [jobListings.shift_type_id],
    references: [shiftTypes.id],
  }),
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

export const userApplicationsRelations = relations(userApplications, ({ one }) => ({
  user: one(users, {
    fields: [userApplications.userId],
    references: [users.id],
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

export const specialtyRelations = relations(specialties, ({ one }) => ({
  profession: one(professions, {
    fields: [specialties.professionId],
    references: [professions.id],
  }),
}));

// Add to existing shiftTypesRelations
export const shiftTypesRelations = relations(shiftTypes, ({ many }) => ({
  jobs: many(jobListings),
  users: many(users),
  userShiftTypes: many(userShiftTypes),
}));

// Add new relations for userShiftTypes
export const userShiftTypesRelations = relations(userShiftTypes, ({ one }) => ({
  user: one(users, {
    fields: [userShiftTypes.userId],
    references: [users.id],
  }),
  shiftType: one(shiftTypes, {
    fields: [userShiftTypes.shiftTypeId],
    references: [shiftTypes.id],
  }),
}));

// Add relationships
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

// Add relations to cities table
export const citiesRelations = relations(cities, ({ many }) => ({
  hospitals: many(cityHospitals),
}));

// Add relations to hospitals table
export const hospitalsRelations = relations(hospitals, ({ many }) => ({
  cities: many(cityHospitals),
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

export const insertShiftTypeSchema = createInsertSchema(shiftTypes);
export const selectShiftTypeSchema = createSelectSchema(shiftTypes);
export type InsertShiftType = typeof shiftTypes.$inferInsert;
export type SelectShiftType = typeof shiftTypes.$inferSelect;

// Add schema validation for the new table at the end of the file
export const insertUserShiftTypeSchema = createInsertSchema(userShiftTypes);
export const selectUserShiftTypeSchema = createSelectSchema(userShiftTypes);
export type InsertUserShiftType = typeof userShiftTypes.$inferInsert;
export type SelectUserShiftType = typeof userShiftTypes.$inferSelect;

export const insertCityHospitalSchema = createInsertSchema(cityHospitals);
export const selectCityHospitalSchema = createSelectSchema(cityHospitals);
export type InsertCityHospital = typeof cityHospitals.$inferInsert;
export type SelectCityHospital = typeof cityHospitals.$inferSelect;