Current User Schema Fields from db/schema.ts:

```typescript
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
```

Mismatches with current form:
1. Form sends `preferredShiftTypes` (array) but schema has `preferredShiftType` (single string)
2. Form tries to send fields that don't exist:
   - prefix
   - firstName
   - lastName
   - suffix
   - goesBy
   - profession
3. Schema uses `fullName` as a single field instead of separate name parts
4. Form is missing some schema fields:
   - role
   - hospitalId
   - preferredCityId
   - position
   - department

Would you like me to propose the changes needed to align the form with this schema?

# Database Schema for Specialty Management

## Core Tables

```typescript
// Professions table - stores available professions
export const professions = pgTable("professions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Specialties table - stores all specialties
export const specialties = pgTable("specialties", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Junction table linking professions to their available specialties
export const professionSpecialties = pgTable("profession_specialties", {
  id: serial("id").primaryKey(),
  professionId: integer("profession_id").notNull().references(() => professions.id),
  specialtyId: integer("specialty_id").notNull().references(() => specialties.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Junction table linking users to their selected specialties
export const userSpecialties = pgTable("user_specialties", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  specialtyId: integer("specialty_id").notNull().references(() => specialties.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
```

## Table Relations

```typescript
// Profession relations
export const professionRelations = relations(professions, ({ many }) => ({
  specialties: many(professionSpecialties),
  users: many(users),
}));

// Specialty relations
export const specialtyRelations = relations(specialties, ({ many }) => ({
  professions: many(professionSpecialties),
  users: many(userSpecialties),
}));

// User-Specialty relations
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
```

## Key API Routes Needed

1. GET `/api/professions/:id/specialties` - Get all specialties for a profession
2. GET `/api/user/specialties` - Get user's selected specialties
3. PUT `/api/user/profile` - Update user profile including specialties

## Flow of Data

1. When a user selects a profession:
   - Frontend calls `/api/professions/:id/specialties`
   - Backend queries profession_specialties table to get available specialties
   - Frontend displays available specialties as buttons

2. When user selects specialties:
   - Frontend accumulates selected specialty IDs in form state
   - On save, sends array of specialty IDs to `/api/user/profile`
   - Backend performs transaction:
     a. Updates user record
     b. Deletes existing user_specialties
     c. Inserts new user_specialties

3. When loading user specialties:
   - Frontend calls `/api/user/specialties`
   - Backend joins user_specialties with specialties table
   - Returns array of {id, name} objects for selected specialties