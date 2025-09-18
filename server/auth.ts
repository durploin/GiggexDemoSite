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
    const rossulnursePassword = await bcrypt.hash('$bluemonkIES5!', SALT_ROUNDS);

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
        isActive: true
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
    
    // Clone nurse1 data to rossulnurse for demo purposes
    await cloneNurseData();
  } catch (error) {
    console.error('Error creating test users:', error);
    throw error;
  }
}

async function cloneNurseData() {
  try {
    console.log('Cloning nurse1 data to rossulnurse...');
    
    const nurse1 = await db.query.users.findFirst({
      where: eq(users.username, 'nurse1')
    });
    const rossulnurse = await db.query.users.findFirst({
      where: eq(users.username, 'rossulnurse')
    });
    
    if (!nurse1 || !rossulnurse) {
      console.log('nurse1 or rossulnurse not found, skipping data cloning');
      return;
    }
    
    // Clone user specialties
    const nurse1Specialties = await db.query.userSpecialties.findMany({
      where: eq(userSpecialties.userId, nurse1.id)
    });
    
    for (const specialty of nurse1Specialties) {
      await db.insert(userSpecialties).values({
        userId: rossulnurse.id,
        specialtyId: specialty.specialtyId
      }).onConflictDoNothing();
    }
    
    // Clone user shift types
    const nurse1ShiftTypes = await db.query.userShiftTypes.findMany({
      where: eq(userShiftTypes.userId, nurse1.id)
    });
    
    for (const shiftType of nurse1ShiftTypes) {
      await db.insert(userShiftTypes).values({
        userId: rossulnurse.id,
        shiftTypeId: shiftType.shiftTypeId,
        isPrimary: shiftType.isPrimary
      }).onConflictDoNothing();
    }
    
    // Clone credentials
    const nurse1Credentials = await db.query.credentials.findMany({
      where: eq(credentials.userId, nurse1.id),
      with: {
        documents: true
      }
    });
    
    for (const credential of nurse1Credentials) {
      const [newCredential] = await db.insert(credentials).values({
        userId: rossulnurse.id,
        categoryId: credential.categoryId,
        title: credential.title,
        description: credential.description,
        status: credential.status,
        verificationStatus: credential.verificationStatus,
        issuer: credential.issuer,
        issueDate: credential.issueDate,
        expiryDate: credential.expiryDate,
        metadata: credential.metadata
      }).returning().catch(() => []);
      
      if (newCredential) {
        // Clone credential documents
        for (const document of credential.documents) {
          await db.insert(credentialDocuments).values({
            credential_id: newCredential.id,
            document_type: document.document_type,
            file_name: document.file_name,
            mime_type: document.mime_type,
            file_path: document.file_path,
            metadata: document.metadata
          }).onConflictDoNothing();
        }
      }
    }
    
    console.log('Successfully cloned nurse1 data to rossulnurse');
  } catch (error) {
    console.error('Error cloning nurse1 data:', error);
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