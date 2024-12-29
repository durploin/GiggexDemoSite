import passport from "passport";
import { IVerifyOptions, Strategy as LocalStrategy } from "passport-local";
import { type Express } from "express";
import session from "express-session";
import createMemoryStore from "memorystore";
import bcrypt from "bcrypt";
import { users, insertUserSchema, type SelectUser } from "@db/schema";
import { db } from "@db";
import { eq } from "drizzle-orm";

const SALT_ROUNDS = 10;

declare global {
  namespace Express {
    interface User extends SelectUser { }
  }
}

export async function createTestUsers() {
  try {
    // Hash password '1234' for test users
    const hashedPassword = await bcrypt.hash('1234', SALT_ROUNDS);

    // Delete existing test users first
    await db.delete(users).where(eq(users.username, 'lindsey'));
    await db.delete(users).where(eq(users.username, 'jay'));
    await db.delete(users).where(eq(users.username, 'guest'));

    // Create test users
    const testUsers = [
      { username: 'lindsey', password: hashedPassword },
      { username: 'jay', password: hashedPassword },
      { username: 'guest', password: hashedPassword }
    ];

    for (const user of testUsers) {
      await db.insert(users).values({
        username: user.username,
        password: user.password,
        email: '',
        fullName: '',
        specialties: [],
        yearsOfExperience: 0,
        certifications: [],
      });
    }

    console.log('Test users created successfully');
  } catch (error) {
    console.error('Error creating test users:', error);
  }
}

export function setupAuth(app: Express) {
  const MemoryStore = createMemoryStore(session);
  const sessionSettings: session.SessionOptions = {
    secret: process.env.REPL_ID || "giggex-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {},
    store: new MemoryStore({
      checkPeriod: 86400000, // prune expired entries every 24h
    }),
  };

  if (app.get("env") === "production") {
    app.set("trust proxy", 1);
    sessionSettings.cookie = {
      secure: true,
    };
  }

  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  // Create test users on startup
  createTestUsers();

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

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: number, done) => {
    try {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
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

      const { username, password } = result.data;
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
          email: '',
          fullName: '',
          specialties: [],
          yearsOfExperience: 0,
          certifications: [],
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
            specialties: newUser.specialties,
            yearsOfExperience: newUser.yearsOfExperience,
            certifications: newUser.certifications,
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
    const result = insertUserSchema.safeParse(req.body);
    if (!result.success) {
      console.log('Login validation failed:', result.error.issues);
      return res
        .status(400)
        .send("Invalid input: " + result.error.issues.map(i => i.message).join(", "));
    }

    const cb = (err: any, user: Express.User, info: IVerifyOptions) => {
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

        console.log('Login successful for user:', user.username);
        return res.json({
          message: "Login successful",
          user: { 
            id: user.id, 
            username: user.username,
            email: user.email,
            fullName: user.fullName,
            specialties: user.specialties,
            yearsOfExperience: user.yearsOfExperience,
            certifications: user.certifications,
            defaultLocation: user.defaultLocation,
            defaultLocationName: user.defaultLocationName,
            defaultRadius: user.defaultRadius,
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