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
