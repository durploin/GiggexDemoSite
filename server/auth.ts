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
  jobApplications, jobListings
} from "@db/schema";
import { db } from "@db";
import { eq, and, asc } from "drizzle-orm";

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
    const hashedPassword = await bcrypt.hash('1234', SALT_ROUNDS);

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

    // Secure demo user password handling
    const isDemoSeedingEnabled = process.env.ENABLE_DEMO_SEEDING === 'true';
    const demoPassword = process.env.DEMO_USER_PASSWORD;
    
    // Security: Only activate rossulnurse if demo seeding is enabled AND password is provided
    let rossulnursePassword = hashedPassword; // Default to test password
    let rossulnurseIsActive = false;
    
    if (isDemoSeedingEnabled) {
      if (demoPassword) {
        rossulnursePassword = await bcrypt.hash(demoPassword, SALT_ROUNDS);
        rossulnurseIsActive = true;
        console.log('Demo seeding enabled with custom password - rossulnurse will be active');
      } else {
        console.warn('WARNING: ENABLE_DEMO_SEEDING=true but no DEMO_USER_PASSWORD provided. Rossulnurse will be inactive.');
      }
    }

    const testUsers = [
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
      },
      {
        username: 'rossulnurse',
        password: rossulnursePassword,
        role: 'nurse',
        email: 'jjohnston@cloudburstdevelopment.com',
        fullName: 'Ross Nurse',
        isActive: rossulnurseIsActive
      }
    ];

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
  } catch (error) {
    console.error('Error creating test users:', error);
    throw error;
  }
}

export async function seedRossulnurseData() {
  try {
    // Only seed demo data if explicitly enabled
    if (process.env.ENABLE_DEMO_SEEDING !== 'true') {
      console.log('Demo seeding disabled, skipping');
      return;
    }
    
    console.log('Starting rossulnurse demo data seeding...');
    
    // Get rossulnurse user
    const rossulnurse = await db.query.users.findFirst({
      where: eq(users.username, 'rossulnurse')
    });
    
    if (!rossulnurse) {
      console.log('Rossulnurse not found, skipping demo data seeding');
      return;
    }
    
    // Ensure required lookup tables have data
    await ensureLookupTables();
    
    // Upsert specialties for rossulnurse
    await upsertUserSpecialties(rossulnurse.id);
    
    // Upsert shift preferences for rossulnurse  
    await upsertUserShiftTypes(rossulnurse.id);
    
    // Upsert demo credentials for rossulnurse
    await upsertDemoCredentials(rossulnurse.id);
    
    // Upsert demo job applications for rossulnurse
    await upsertDemoJobApplications(rossulnurse.id);
    
    console.log('Demo data seeding completed for rossulnurse');
  } catch (error) {
    console.error('Error seeding rossulnurse demo data:', error);
    // Don't throw - this is non-critical for app functionality
  }
}

async function ensureLookupTables() {
  // Ensure specialties exist
  const requiredSpecialties = ['Critical Care', 'Emergency Medicine'];
  for (const specialtyName of requiredSpecialties) {
    await db.insert(specialties).values({ name: specialtyName }).onConflictDoNothing();
  }
  
  // Ensure shift types exist
  const requiredShiftTypes = ['Night', 'Rotating', 'Day'];
  for (const shiftName of requiredShiftTypes) {
    await db.insert(shiftTypes).values({ name: shiftName }).onConflictDoNothing();
  }
  
  // Ensure credential categories exist
  const requiredCategories = ['Identification', 'Education', 'Licenses', 'Certifications', 'Professional Experience'];
  for (const categoryName of requiredCategories) {
    await db.insert(credentialCategories).values({ name: categoryName }).onConflictDoNothing();
  }
}

async function upsertUserSpecialties(userId: number) {
  const criticalCareSpecialty = await db.query.specialties.findFirst({
    where: eq(specialties.name, 'Critical Care')
  });
  const emergencySpecialty = await db.query.specialties.findFirst({
    where: eq(specialties.name, 'Emergency Medicine')
  });
  
  if (criticalCareSpecialty) {
    await db.insert(userSpecialties).values({
      userId,
      specialtyId: criticalCareSpecialty.id
    }).onConflictDoNothing();
  }
  
  if (emergencySpecialty) {
    await db.insert(userSpecialties).values({
      userId,
      specialtyId: emergencySpecialty.id
    }).onConflictDoNothing();
  }
}

async function upsertUserShiftTypes(userId: number) {
  const nightShift = await db.query.shiftTypes.findFirst({
    where: eq(shiftTypes.name, 'Night')
  });
  const rotatingShift = await db.query.shiftTypes.findFirst({
    where: eq(shiftTypes.name, 'Rotating')
  });
  
  if (nightShift) {
    await db.insert(userShiftTypes).values({
      userId,
      shiftTypeId: nightShift.id,
      isPrimary: false
    }).onConflictDoNothing();
  }
  
  if (rotatingShift) {
    await db.insert(userShiftTypes).values({
      userId,
      shiftTypeId: rotatingShift.id,
      isPrimary: true
    }).onConflictDoNothing();
  }
}

async function upsertDemoCredentials(userId: number) {
  const credentialData = [
    { name: 'Identification', data: 'Name: Elizabeth Glynn, BSN, RN\nEmail: betsy.glynn1@gmail.com\nPhone: 631.560.5226\nLicense: NY RN 123456' },
    { name: 'Education', data: 'Bachelor of Science in Nursing (BSN) Cum Laude - George Washington University (August 2018)\nBachelor of Arts in English (BA) - College of the Holy Cross (May 2016)' },
    { name: 'Licenses', data: 'New York State RN License #123456\nExpires: 12/31/2025\nStatus: Active' },
    { name: 'Certifications', data: 'BLS (Basic Life Support) - American Heart Association\nACLS (Advanced Cardiac Life Support) - American Heart Association\nPALS (Pediatric Advanced Life Support) - American Heart Association' },
    { name: 'Professional Experience', data: 'Critical Care Nurse - Mount Sinai Hospital (2019-Present)\nEmergency Department Nurse - NYU Langone (2018-2019)\n5+ years of experience in high-acuity settings' }
  ];
  
  for (const credData of credentialData) {
    const category = await db.query.credentialCategories.findFirst({
      where: eq(credentialCategories.name, credData.name)
    });
    
    if (category) {
      // Check if this specific credential already exists
      const existingCredential = await db.query.credentials.findFirst({
        where: and(
          eq(credentials.userId, userId),
          eq(credentials.categoryId, category.id),
          eq(credentials.data, credData.data)
        )
      });
      
      if (!existingCredential) {
        const [credential] = await db.insert(credentials).values({
          userId,
          categoryId: category.id,
          data: credData.data,
          status: 'active',
          verificationStatus: 'verified'
        }).returning();
        
        // Create a demo document metadata-only (no actual file)
        await db.insert(credentialDocuments).values({
          credentialId: credential.id,
          documentType: 'cv',
          filename: `${credData.name.toLowerCase().replace(/\s+/g, '_')}_demo.pdf`,
          mimeType: 'application/pdf',
          filePath: null, // No actual file - metadata only
          metadata: {
            extractedData: {
              category: credData.name,
              content: credData.data,
              processingStatus: 'completed'
            }
          }
        });
      }
    }
  }
}

async function upsertDemoJobApplications(userId: number) {
  // Check if rossulnurse already has applications
  const existingApplications = await db.query.jobApplications.findMany({
    where: eq(jobApplications.applicantId, userId)
  });
  
  if (existingApplications.length > 0) {
    console.log(`Rossulnurse already has ${existingApplications.length} job applications, skipping demo applications`);
    return;
  }
  
  // Get some sample job listings for demo applications (fixed variable shadowing and orderBy)
  const listings = await db.query.jobListings.findMany({
    where: eq(jobListings.isDeleted, false),
    limit: 3,
    orderBy: asc(jobListings.postedAt)
  });
  
  if (listings.length === 0) {
    console.warn('No job listings found for demo applications');
    return;
  }
  
  const applicationStatuses = ['pending', 'under_review', 'rejected'];
  const coverLetters = [
    'Dear Hiring Manager,\n\nI am excited to apply for this critical care position. My 5+ years of experience in high-acuity settings has prepared me well for this role. I am particularly drawn to your facility\'s commitment to patient-centered care.\n\nBest regards,\nElizabeth Glynn',
    'Hello,\n\nI am interested in this emergency medicine position. My background includes extensive experience in fast-paced emergency departments, and I hold current certifications in BLS, ACLS, and PALS.\n\nThank you for your consideration,\nElizabeth Glynn',
    'Dear Team,\n\nI would like to be considered for this nursing position. My clinical experience and dedication to patient care make me a strong candidate for your team.\n\nSincerely,\nElizabeth Glynn'
  ];
  
  let createdCount = 0;
  // Create demo applications for different job listings
  for (let i = 0; i < Math.min(listings.length, 3); i++) {
    const listing = listings[i];
    const status = applicationStatuses[i];
    const coverLetter = coverLetters[i];
    
    try {
      await db.insert(jobApplications).values({
        applicantId: userId,
        jobListingId: listing.id,
        status,
        coverLetter,
        appliedAt: new Date(Date.now() - (i + 1) * 24 * 60 * 60 * 1000) // Applied 1-3 days ago
      }).onConflictDoNothing();
      createdCount++;
    } catch (error) {
      console.error(`Failed to create demo application ${i + 1}:`, error);
    }
  }
  
  console.log(`Created ${createdCount} demo job applications for rossulnurse`);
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
  createTestUsers()
    .then(() => seedRossulnurseData())
    .catch(console.error);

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
    console.log('Login request received:', req.body);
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