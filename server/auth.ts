import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { type Express } from "express";
import session from "express-session";
import createMemoryStore from "memorystore";
import bcrypt from "bcrypt";
import { users, hospitals, insertUserSchema, type SelectUser } from "@db/schema";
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

    const testUsers = [
      {
        username: 'admin',
        password: hashedPassword,
        role: 'hospital_recruiter',
        hospitalId: sfGeneral.id
      },
      {
        username: 'recruiter',
        password: hashedPassword,
        role: 'hospital_recruiter',
        hospitalId: sfGeneral.id
      },
      {
        username: 'nurse1',
        password: hashedPassword,
        role: 'nurse'
      },
      {
        username: 'nurse2',
        password: hashedPassword,
        role: 'nurse'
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

export function setupAuth(app: Express) {
  const MemoryStore = createMemoryStore(session);

  // Log environment information
  console.log('Environment:', app.get('env'));
  console.log('Trust proxy:', app.get('trust proxy'));

  const sessionSettings: session.SessionOptions = {
    secret: process.env.REPL_ID || "giggex-secret",
    resave: false,
    saveUninitialized: false,
    name: 'giggex.sid', // Explicit session name
    cookie: {
      secure: false, // Development mode
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      sameSite: 'lax',
      path: '/'
    },
    store: new MemoryStore({
      checkPeriod: 86400000, // prune expired entries every 24h
    }),
  };

  // Configure for production if needed
  if (app.get("env") === "production") {
    app.set("trust proxy", 1);
    sessionSettings.cookie = {
      secure: true,
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000,
      sameSite: 'none',
      path: '/'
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
        console.log('Login attempt:', { username });
        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.username, username))
          .limit(1);

        if (!user) {
          console.log('User not found:', username);
          return done(null, false, { message: "Incorrect username." });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        console.log('Password check:', { username, isMatch });

        if (!isMatch) {
          return done(null, false, { message: "Incorrect password." });
        }

        console.log('Login successful:', { username, userId: user.id });
        return done(null, user);
      } catch (err) {
        console.error('Login error:', err);
        return done(err);
      }
    })
  );

  passport.serializeUser((user, done) => {
    console.log('Serializing user:', { userId: user.id });
    done(null, user.id);
  });

  passport.deserializeUser(async (id: number, done) => {
    try {
      console.log('Deserializing user:', { userId: id });
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

      if (!user) {
        console.log('User not found during deserialization:', { userId: id });
        return done(new Error('User not found'));
      }

      console.log('User deserialized:', { userId: id, role: user.role });
      done(null, user);
    } catch (err) {
      console.error('Deserialization error:', err);
      done(err);
    }
  });

  app.post("/api/login", (req, res, next) => {
    console.log('Login request headers:', req.headers);
    console.log('Login request body:', req.body);

    passport.authenticate("local", (err: any, user: Express.User, info: any) => {
      if (err) {
        console.error('Authentication error:', err);
        return next(err);
      }

      if (!user) {
        console.log('Authentication failed:', info?.message);
        return res.status(400).json({ error: info?.message || "Login failed" });
      }

      req.logIn(user, (err) => {
        if (err) {
          console.error('Session creation error:', err);
          return next(err);
        }

        // Log session information after login
        console.log('Login successful. Session:', {
          id: req.sessionID,
          cookie: req.session?.cookie,
          authenticated: req.isAuthenticated()
        });

        return res.json({
          message: "Login successful",
          user: {
            id: user.id,
            username: user.username,
            role: user.role,
            hospitalId: user.hospitalId
          }
        });
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res) => {
    const username = req.user?.username;
    console.log('Logout request:', { username, sessionId: req.sessionID });

    req.logout((err) => {
      if (err) {
        console.error('Logout error:', err);
        return res.status(500).json({ error: "Logout failed" });
      }

      req.session.destroy((err) => {
        if (err) {
          console.error('Session destruction error:', err);
          return res.status(500).json({ error: "Failed to clear session" });
        }
        res.clearCookie('giggex.sid');
        console.log('Logout successful:', { username });
        res.json({ message: "Logout successful" });
      });
    });
  });

  app.get("/api/user", (req, res) => {
    console.log('User request:', {
      sessionId: req.sessionID,
      authenticated: req.isAuthenticated(),
      session: req.session,
      user: req.user
    });

    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const response = {
      id: req.user.id,
      username: req.user.username,
      role: req.user.role,
      hospitalId: req.user.hospitalId
    };

    console.log('Returning user data:', response);
    res.json(response);
  });
}