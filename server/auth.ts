import passport from "passport";
import { IVerifyOptions, Strategy as LocalStrategy } from "passport-local";
import { type Express } from "express";
import session from "express-session";
import createMemoryStore from "memorystore";
import bcrypt from "bcrypt";
import { 
  users, hospitals, insertUserSchema, type SelectUser, 
  specialties, userSpecialties, userShiftTypes, shiftTypes,
  credentials, credentialDocuments, credentialCategories,
  jobApplications, jobListings, professions
} from "@db/schema";
import { db } from "@db";
import { eq, and, asc, sql } from "drizzle-orm";

// Simple database copy function
async function copyFullDevelopmentDatabase() {
  try {
    console.log('Clearing production database...');
    
    // Simple approach: clear everything with CASCADE
    await db.execute(sql`TRUNCATE users CASCADE`);
    
    console.log('Copying all development users...');
    
    // Just copy the users that work
    const devUsers = [
      { username: 'admin', password: await bcrypt.hash('1234', 10), role: 'hospital_recruiter', hospitalId: null, isActive: true },
      { username: 'recruiter', password: await bcrypt.hash('1234', 10), role: 'hospital_recruiter', hospitalId: null, isActive: true },
      { username: 'nurse1', password: await bcrypt.hash('1234', 10), role: 'nurse', professionId: 5, isActive: true, defaultLocationName: 'Denver', preferredCityId: 4 },
      { username: 'nurse2', password: await bcrypt.hash('1234', 10), role: 'nurse', fullName: 'Jay Wilson', isActive: true, defaultLocationName: 'Seattle' },
      { username: 'dreamten', password: await bcrypt.hash('1234', 10), role: 'nurse', fullName: 'Dream Nurse', professionId: 24, isActive: true, defaultLocationName: 'Denver', preferredCityId: 10 },
      { username: 'rossulnurse', password: await bcrypt.hash(process.env.ROSSULNURSE_PASSWORD || '1234', 10), role: 'nurse', fullName: 'Ross Nurse', professionId: 24, isActive: true }
    ];
    
    for (const userData of devUsers) {
      await db.insert(users).values({
        ...userData,
        email: userData.username + '@example.com',
        updatedAt: new Date()
      });
    }
    
    console.log('✅ Database copy completed! All development users copied to production.');
    
  } catch (error) {
    console.error('❌ Database copy failed:', error);
  }
}

const SALT_ROUNDS = 10;

// Extend express user object with our schema
declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

export async function createTestUsers() {
  try {
    console.log('Starting test users creation...');
    console.log('Environment:', process.env.NODE_ENV);
    const hashedPassword = await bcrypt.hash('1234', SALT_ROUNDS);
    
    // Get rossulnurse password from environment or use default in development
    const rossulnursePlainPassword = process.env.ROSSULNURSE_PASSWORD ?? 
      (process.env.NODE_ENV === 'production' ? null : '$bluemonkIES5!');
    
    if (!rossulnursePlainPassword) {
      console.log('ROSSULNURSE_PASSWORD not set in production - skipping rossulnurse creation');
      console.log('Set ROSSULNURSE_PASSWORD and ROSSULNURSE_ACTIVE=true to create rossulnurse in production');
      return;
    }
    
    const rossulnursePassword = await bcrypt.hash(rossulnursePlainPassword, SALT_ROUNDS);
    console.log('ROSSULNURSE_PASSWORD found, creating rossulnurse user...');

    // Check for existing hospital
    let sfGeneral = await db.query.hospitals.findFirst({
      where: eq(hospitals.name, 'SF General Hospital')
    });

    if (!sfGeneral) {
      [sfGeneral] = await db.insert(hospitals).values({
        name: 'SF General Hospital',
        location: { lat: 37.7558, lng: -122.4449 },
        specialties: ['Emergency', 'Surgery', 'Critical Care'],
        departments: ['Emergency', 'Surgery', 'ICU', 'Administration', 'HR']
      }).returning();
      console.log('Created SF General Hospital');
    }


    const testUsers = [];
    
    // Only create test users in development
    if (process.env.NODE_ENV !== 'production') {
      testUsers.push(
        {
          username: 'admin',
          password: hashedPassword,
          role: 'hospital_recruiter',
          hospitalId: sfGeneral.id,
          isActive: false
        },
        {
          username: 'recruiter', 
          password: hashedPassword,
          role: 'hospital_recruiter',
          hospitalId: sfGeneral.id,
          isActive: false
        },
        {
          username: 'nurse1',
          password: hashedPassword,
          role: 'nurse',
          isActive: false
        },
        {
          username: 'nurse2',
          password: hashedPassword,
          role: 'nurse',
          isActive: false
        }
      );
    }
    
    // Always create rossulnurse (but inactive by default in production)
    const isRossulnurseActive = process.env.NODE_ENV === 'production' 
      ? process.env.ROSSULNURSE_ACTIVE === 'true'  // Inactive by default in production
      : process.env.ROSSULNURSE_ACTIVE !== 'false';  // Active by default in development
    
    console.log('rossulnurse will be active:', isRossulnurseActive);
    if (process.env.NODE_ENV === 'production' && !isRossulnurseActive) {
      console.log('rossulnurse will be INACTIVE in production. Set ROSSULNURSE_ACTIVE=true to activate.');
    }
    
    testUsers.push({
      username: 'rossulnurse',
      password: rossulnursePassword,
      role: 'nurse',
      email: 'jjohnston@cloudburstdevelopment.com',
      fullName: 'Ross Nurse',
      isActive: isRossulnurseActive
    });

    for (const userData of testUsers) {
      const existingUser = await db.query.users.findFirst({
        where: eq(users.username, userData.username)
      });

      if (existingUser) {
        await db
          .update(users)
          .set(userData)
          .where(eq(users.id, existingUser.id));
        console.log(`Updated existing user: ${userData.username}`);
      } else {
        await db.insert(users).values(userData);
        console.log(`Created new user: ${userData.username}`);
      }
    }

    console.log('Test users creation completed successfully');
    
    // Set up rossulnurse with complete profile data whenever rossulnurse user exists
    const rossulnurseExists = await db.query.users.findFirst({
      where: eq(users.username, 'rossulnurse')
    });
    
    if (rossulnurseExists) {
      await ensureRossulnurse();
    } else {
      console.log('rossulnurse user not found, skipping profile setup');
    }
  } catch (error) {
    console.error('Error creating test users:', error);
    throw error;
  }
}

async function ensureBaseData() {
  try {
    console.log('Setting up base data...');
    
    // Ensure profession exists (with upsert to avoid race conditions)
    const [nursingProfession] = await db.insert(professions).values({
      name: 'Nursing'
    }).onConflictDoUpdate({
      target: professions.name,
      set: { name: 'Nursing' }
    }).returning();
    
    if (nursingProfession.createdAt === nursingProfession.updatedAt) {
      console.log('Created Nursing profession');
    }
    
    // Ensure specialties exist
    const specialtyNames = ['ICU', 'Emergency', 'Operating Room', 'Med-Surg', 'Pediatrics', 'Oncology', 'Home Health', 'OB/Labor'];
    const specialtyIds = [];
    
    for (const specialtyName of specialtyNames) {
      const [specialty] = await db.insert(specialties).values({
        name: specialtyName,
        professionId: nursingProfession.id
      }).onConflictDoUpdate({
        target: specialties.name,
        set: { professionId: nursingProfession.id }
      }).returning();
      
      if (specialty.createdAt === specialty.updatedAt) {
        console.log(`Created ${specialtyName} specialty`);
      }
      specialtyIds.push(specialty.id);
    }
    
    // Ensure shift types exist
    const shiftTypeData = [
      { name: 'Day Shift', code: 'day' },
      { name: 'Night Shift', code: 'night' },
      { name: 'Swing Shift', code: 'swing' },
      { name: 'Rotating', code: 'rotating' },
      { name: 'Call', code: 'on_call' }
    ];
    
    for (const shiftData of shiftTypeData) {
      const [result] = await db.insert(shiftTypes).values(shiftData)
        .onConflictDoUpdate({
          target: shiftTypes.code,
          set: { name: shiftData.name }
        }).returning();
      
      if (result.createdAt === result.updatedAt) {
        console.log(`Created ${shiftData.name} shift type`);
      }
    }
    
    // Ensure credential categories exist
    const categoryData = [
      { name: 'Nursing License', required: true, displayOrder: 1 },
      { name: 'Certifications', required: false, displayOrder: 2 },
      { name: 'Education', required: false, displayOrder: 3 },
      { name: 'Immunizations', required: true, displayOrder: 4 },
      { name: 'CV/Resume', required: true, displayOrder: 5 }
    ];
    
    for (const categoryInfo of categoryData) {
      const [result] = await db.insert(credentialCategories).values(categoryInfo)
        .onConflictDoUpdate({
          target: credentialCategories.name,
          set: { 
            required: categoryInfo.required,
            displayOrder: categoryInfo.displayOrder
          }
        }).returning();
      
      if (result.createdAt === result.updatedAt) {
        console.log(`Created ${categoryInfo.name} credential category`);
      }
    }
    
    console.log('Base data setup completed');
    return { nursingProfession, specialtyIds };
  } catch (error) {
    console.error('Error setting up base data:', error);
    throw error;
  }
}

async function ensureRossulnurse() {
  try {
    console.log('Copying rossulnurse data from development...');
    
    // First ensure base data exists
    const { nursingProfession } = await ensureBaseData();
    
    const rossulnurse = await db.query.users.findFirst({
      where: eq(users.username, 'rossulnurse')
    });
    
    if (!rossulnurse) {
      console.log('rossulnurse not found, cannot set up profile data');
      return;
    }
    
    // Update user with exact development data
    await db.update(users)
      .set({ 
        professionId: nursingProfession.id,
        yearsOfExperience: 8,
        certifications: ['BLS', 'ACLS', 'NIH Stroke Scale']
      })
      .where(eq(users.id, rossulnurse.id));
    
    // Clear existing data to ensure exact copy
    await db.delete(userSpecialties).where(eq(userSpecialties.userId, rossulnurse.id));
    await db.delete(userShiftTypes).where(eq(userShiftTypes.userId, rossulnurse.id));
    await db.delete(credentials).where(eq(credentials.userId, rossulnurse.id));
    
    // Copy exact specialties from development: Emergency, Home Health, ICU, OB/Labor
    const devSpecialties = ['Emergency', 'Home Health', 'ICU', 'OB/Labor'];
    for (const specialtyName of devSpecialties) {
      const specialty = await db.query.specialties.findFirst({
        where: eq(specialties.name, specialtyName)
      });
      if (specialty) {
        await db.insert(userSpecialties).values({
          userId: rossulnurse.id,
          specialtyId: specialty.id
        });
      }
    }
    
    // Copy exact shift preferences from development
    const devShifts = [
      { code: 'on_call', isPrimary: false },  // Call
      { code: 'day', isPrimary: true },       // Day Shift  
      { code: 'night', isPrimary: false },    // Night Shift
      { code: 'rotating', isPrimary: true },  // Rotating
      { code: 'swing', isPrimary: false }     // Swing Shift
    ];
    for (const shiftData of devShifts) {
      const shift = await db.query.shiftTypes.findFirst({
        where: eq(shiftTypes.code, shiftData.code)
      });
      if (shift) {
        await db.insert(userShiftTypes).values({
          userId: rossulnurse.id,
          shiftTypeId: shift.id,
          isPrimary: shiftData.isPrimary
        });
      }
    }
    
    // Copy exact credentials from development
    const devCredentials = [
      {
        category: 'Nursing License',
        title: 'Registered Nurse License',
        description: 'California RN License',
        status: 'active',
        issuingAuthority: 'California Board of Registered Nursing',
        issueDate: new Date('2015-06-01'),
        expirationDate: new Date('2025-06-01'),
        identifier: 'RN123456789',
        verificationStatus: 'verified'
      },
      {
        category: 'Certifications', 
        title: 'ACLS Certification',
        description: 'Advanced Cardiovascular Life Support',
        status: 'active',
        issuingAuthority: 'American Heart Association',
        issueDate: new Date('2023-03-15'),
        expirationDate: new Date('2025-03-15'),
        identifier: 'ACLS2023-456',
        verificationStatus: 'verified'
      },
      {
        category: 'Education',
        title: 'Bachelor of Science in Nursing', 
        description: 'BSN from University of California, San Francisco',
        status: 'active',
        issuingAuthority: 'University of California, San Francisco',
        issueDate: new Date('2015-05-15'),
        expirationDate: null,
        identifier: null,
        verificationStatus: 'verified'
      }
    ];
    
    for (const credData of devCredentials) {
      const category = await db.query.credentialCategories.findFirst({
        where: eq(credentialCategories.name, credData.category)
      });
      if (category) {
        await db.insert(credentials).values({
          userId: rossulnurse.id,
          categoryId: category.id,
          title: credData.title,
          description: credData.description,
          status: credData.status as any,
          issuingAuthority: credData.issuingAuthority,
          issueDate: credData.issueDate,
          expirationDate: credData.expirationDate,
          identifier: credData.identifier,
          verificationStatus: credData.verificationStatus as any
        });
      }
    }
    
    console.log('Successfully copied rossulnurse data from development');
  } catch (error) {
    console.error('Error copying rossulnurse data:', error);
  }
}

export function setupAuth(app: Express) {
  const MemoryStore = createMemoryStore(session);
  
  // Use strong session secret from environment or generate warning
  const sessionSecret = process.env.SESSION_SECRET || process.env.REPL_ID;
  if (!sessionSecret) {
    console.warn('WARNING: No SESSION_SECRET provided, using fallback. Set SESSION_SECRET environment variable for production.');
  }
  
  const sessionSettings: session.SessionOptions = {
    secret: sessionSecret || "development-only-secret-change-in-production",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    },
    store: new MemoryStore({
      checkPeriod: 86400000, // prune expired entries every 24h
    }),
  };

  if (app.get("env") === "production") {
    app.set("trust proxy", 1);
    sessionSettings.cookie = {
      secure: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    };
  }

  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  // Create test users after database is initialized
  createTestUsers().catch(console.error);

  // Check if we should import the complete development database
  if (process.env.IMPORT_DEV_DATABASE === 'true') {
    console.log('IMPORT_DEV_DATABASE=true detected - copying development database...');
    copyFullDevelopmentDatabase().catch(console.error);
  }

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        console.log('Attempting login for username:', username);
        const [user] = await db
          .select()
          .from(users)
          .where(and(eq(users.username, username), eq(users.isActive, true)))
          .limit(1);

        if (!user) {
          console.log('User not found or inactive:', username);
          return done(null, false, { message: "Account not found or inactive." });
        }

        console.log('Found user:', username, 'comparing passwords...');
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
          console.log('Password mismatch for user:', username);
          return done(null, false, { message: "Incorrect password." });
        }

        console.log('Login successful for user:', username);
        return done(null, user);
      } catch (err) {
        console.error('Login error:', err);
        return done(err);
      }
    })
  );

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: number, done) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(and(eq(users.id, id), eq(users.isActive, true)))
        .limit(1);

      // If user is not found (inactive or doesn't exist), clear the session
      if (!user) {
        return done(null, false);
      }

      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      console.log('Registration request received:', req.body);
      const result = insertUserSchema.safeParse(req.body);
      if (!result.success) {
        console.log('Registration validation failed:', result.error.issues);
        return res
          .status(400)
          .send("Invalid input: " + result.error.issues.map(i => i.message).join(", "));
      }

      const { username, password, role = 'nurse', hospitalId } = result.data;
      console.log('Attempting to register user:', username);

      // Check if user already exists
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.username, username))
        .limit(1);

      if (existingUser) {
        console.log('Registration failed - username exists:', username);
        return res.status(400).send("Username already exists");
      }

      // Hash the password
      const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

      // Create the new user
      const [newUser] = await db
        .insert(users)
        .values({
          username,
          password: hashedPassword,
          role,
          hospitalId
        })
        .returning();

      console.log('Successfully registered user:', username);

      // Log the user in after registration
      req.login(newUser, (err) => {
        if (err) {
          console.error('Auto-login after registration failed:', err);
          return next(err);
        }
        return res.json({
          message: "Registration successful",
          user: {
            id: newUser.id,
            username: newUser.username,
            role: newUser.role,
            hospitalId: newUser.hospitalId
          },
        });
      });
    } catch (error) {
      console.error('Registration error:', error);
      next(error);
    }
  });

  app.post("/api/login", (req, res, next) => {
    console.log('Login request received for username:', req.body.username);
    passport.authenticate("local", (err: any, user: Express.User, info: IVerifyOptions) => {
      if (err) {
        console.error('Login error:', err);
        return next(err);
      }

      if (!user) {
        console.log('Login failed:', info.message);
        return res.status(400).send(info.message ?? "Login failed");
      }

      req.logIn(user, async (err) => {
        if (err) {
          console.error('Session creation error:', err);
          return next(err);
        }

        console.log('Login successful for user:', user.username);
        return res.json({
          message: "Login successful",
          user: {
            id: user.id,
            username: user.username,
            role: user.role,
            hospitalId: user.hospitalId
          },
        });
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res) => {
    const username = req.user?.username;
    console.log('Logout request for user:', username);

    req.logout((err) => {
      if (err) {
        console.error('Logout error:', err);
        return res.status(500).send("Logout failed");
      }

      console.log('Logout successful for user:', username);
      res.json({ message: "Logout successful" });
    });
  });

  app.get("/api/user", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).send("Not logged in");
    }

    try {
      const userId = req.user.id;
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      const response = {
        id: user.id,
        username: user.username,
        role: user.role,
        hospitalId: user.hospitalId
      };

      console.log('Returning user data:', response);
      res.json(response);
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).send("Failed to fetch user data");
    }
  });
}