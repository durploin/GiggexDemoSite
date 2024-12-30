import passport from "passport";
import { IVerifyOptions, Strategy as LocalStrategy } from "passport-local";
import { type Express } from "express";
import session from "express-session";
import createMemoryStore from "memorystore";
import bcrypt from "bcrypt";
import { users, cities, insertUserSchema, type SelectUser } from "@db/schema";
import { db } from "@db";
import { eq } from "drizzle-orm";

const SALT_ROUNDS = 10;

// Extend express user object with our schema
declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

export async function createTestUsers() {
  try {
    console.log('Creating test users...');
    // Hash password '1234' for test users
    const hashedPassword = await bcrypt.hash('1234', SALT_ROUNDS);

    // Check for existing city
    let sanFrancisco = await db.query.cities.findFirst({
      where: eq(cities.name, 'San Francisco')
    });

    // Create city if it doesn't exist
    if (!sanFrancisco) {
      [sanFrancisco] = await db.insert(cities).values({
        name: 'San Francisco',
        coordinates: { lat: 37.7749, lng: -122.4194 }
      }).returning();
      console.log('Created San Francisco city');
    }

    // Check if test nurse users already exist
    const existingTestUsers = await db.query.users.findMany({
      where: eq(users.username, 'jay')
    });

    if (existingTestUsers.length === 0) {
      // Create test nurse users
      await db.insert(users).values({
        username: 'jay',
        password: hashedPassword,
        email: 'jay@example.com',
        fullName: 'Jay Wilson',
        role: 'nurse',
        specialties: ['Anesthesia', 'Critical Care', 'Surgery', 'Cardiology', 'Labor & Delivery', 'Trauma', 'Orthopedics', 'General Medicine', 'Neurology', 'Oncology', 'Pediatrics', 'Emergency'],
        yearsOfExperience: 0,
        certifications: ['RN', 'CNOR'],
        defaultLocation: { lat: 37.7749, lng: -122.4194 },
        defaultLocationName: 'San Francisco',
        defaultRadius: 80,
        preferredShiftType: 'Day'
      });
      console.log('Created test nurse user: jay');
    }

    console.log('Test users creation completed successfully');
  } catch (error) {
    console.error('Error creating test users:', error);
    throw error;
  }
}

export function setupAuth(app: Express) {
  const MemoryStore = createMemoryStore(session);
  const sessionSettings: session.SessionOptions = {
    secret: process.env.REPL_ID || "giggex-secret",
    resave: true, // Changed to true to ensure session is saved
    saveUninitialized: true, // Changed to true to ensure new sessions are saved
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      secure: app.get("env") === "production",
      httpOnly: true
    },
    store: new MemoryStore({
      checkPeriod: 24 * 60 * 60 * 1000, // Prune expired entries every 24h
      stale: false // Don't serve stale sessions
    }),
  };

  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  // Create test users on startup
  createTestUsers().catch(console.error);

  passport.serializeUser((user, done) => {
    console.log('Serializing user:', user.id);
    done(null, user.id);
  });

  passport.deserializeUser(async (id: number, done) => {
    try {
      console.log('Deserializing user:', id);
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

      if (!user) {
        console.error('User not found during deserialization:', id);
        return done(null, false);
      }

      console.log('Successfully deserialized user:', user.id);
      done(null, user);
    } catch (err) {
      console.error('Error deserializing user:', err);
      done(err);
    }
  });

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        console.log('Attempting login for username:', username);
        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.username, username))
          .limit(1);

        if (!user) {
          console.log('User not found:', username);
          return done(null, false, { message: "Incorrect username." });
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

      const { username, password, email = '', fullName = '', role = 'nurse' } = result.data;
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
          email,
          fullName,
          role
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
            email: newUser.email,
            fullName: newUser.fullName,
            role: newUser.role
          },
        });
      });
    } catch (error) {
      console.error('Registration error:', error);
      next(error);
    }
  });

  app.post("/api/login", (req, res, next) => {
    console.log('Login request received:', { username: req.body.username });
    const result = insertUserSchema.safeParse(req.body);
    if (!result.success) {
      console.log('Login validation failed:', result.error.issues);
      return res
        .status(400)
        .send("Invalid input: " + result.error.issues.map(i => i.message).join(", "));
    }

    const cb = (err: any, user: Express.User | false, info: IVerifyOptions) => {
      if (err) {
        console.error('Login error:', err);
        return next(err);
      }

      if (!user) {
        console.log('Login failed:', info.message);
        return res.status(400).send(info.message ?? "Login failed");
      }

      req.logIn(user, (err) => {
        if (err) {
          console.error('Session creation error:', err);
          return next(err);
        }

        console.log('Login successful for user:', user.username, 'with role:', user.role);
        return res.json({
          message: "Login successful",
          user: {
            id: user.id,
            username: user.username,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
            specialties: user.specialties,
            yearsOfExperience: user.yearsOfExperience,
            certifications: user.certifications,
            defaultLocation: user.defaultLocation,
            defaultLocationName: user.defaultLocationName,
            defaultRadius: user.defaultRadius,
            preferredShiftType: user.preferredShiftType,
            hospitalId: user.hospitalId,
            department: user.department,
            position: user.position
          },
        });
      });
    };

    passport.authenticate("local", cb)(req, res, next);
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

  app.get("/api/user", (req, res) => {
    if (req.isAuthenticated()) {
      return res.json(req.user);
    }

    res.status(401).send("Not logged in");
  });
}