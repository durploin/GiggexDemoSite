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
    console.log('Environment:', process.env.NODE_ENV);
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


    // Only create test users in development
    if (process.env.NODE_ENV !== 'production') {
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
          isActive: true
        },
        {
          username: 'nurse2',
          password: hashedPassword,
          role: 'nurse',
          isActive: false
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
    }

    console.log('Test users creation completed successfully');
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