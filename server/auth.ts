import passport from "passport";
import { IVerifyOptions, Strategy as LocalStrategy } from "passport-local";
import { type Express } from "express";
import session from "express-session";
import createMemoryStore from "memorystore";
import bcrypt from "bcrypt";
import { users, hospitals, professions, insertUserSchema, type SelectUser, userSpecialties, specialties, professionSpecialties } from "@db/schema";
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
        email: 'admin@sfgeneral.com',
        fullName: 'Sarah Admin',
        role: 'hospital_recruiter',
        hospitalId: sfGeneral.id,
        department: 'Administration',
        position: 'Hospital Administrator'
      },
      {
        username: 'recruiter',
        password: hashedPassword,
        email: 'recruiter@sfgeneral.com',
        fullName: 'Robert Recruiter',
        role: 'hospital_recruiter',
        hospitalId: sfGeneral.id,
        department: 'HR',
        position: 'Senior Recruiter'
      },
      {
        username: 'nurse1',
        password: hashedPassword,
        email: 'nurse1@example.com',
        fullName: 'Lindsey Thompson',
        role: 'nurse',
        specialties: ['Critical Care', 'Emergency'],
        yearsOfExperience: 5,
        certifications: ['RN', 'CCRN']
      },
      {
        username: 'nurse2',
        password: hashedPassword,
        email: 'nurse2@example.com',
        fullName: 'Jay Wilson',
        role: 'nurse',
        specialties: ['Surgery', 'Trauma'],
        yearsOfExperience: 3,
        certifications: ['RN', 'CNOR']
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
  const sessionSettings: session.SessionOptions = {
    secret: process.env.REPL_ID || "giggex-secret",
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

      // Add the profession name if professionId exists
      if (user.professionId) {
        const [profession] = await db
          .select()
          .from(professions)
          .where(eq(professions.id, user.professionId))
          .limit(1);

        if (profession) {
          (user as any).profession = profession.name;
        }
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

        // Add profession name if professionId exists
        let professionName = null;
        if (user.professionId) {
          const [profession] = await db
            .select()
            .from(professions)
            .where(eq(professions.id, user.professionId))
            .limit(1);

          if (profession) {
            professionName = profession.name;
          }
        }

        console.log('Login successful for user:', user.username);
        return res.json({
          message: "Login successful",
          user: {
            ...user,
            profession: professionName,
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

  app.put("/api/user/profile", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).send("Not logged in");
    }

    try {
      const userId = req.user.id;
      const updates = req.body;
      console.log('Profile update request:', updates);

      // Convert specialty IDs to numbers and ensure it's an array
      const specialtyIds = Array.isArray(updates.specialtyIds) 
        ? updates.specialtyIds.map(Number).filter(id => !isNaN(id))
        : [];
      console.log('Formatted specialty IDs:', specialtyIds);

      // Start a transaction
      await db.transaction(async (tx) => {
        // First update the user record without specialties
        const [updatedUser] = await tx
          .update(users)
          .set({
            email: updates.email,
            fullName: updates.fullName,
            professionId: updates.professionId,
            yearsOfExperience: updates.yearsOfExperience,
            certifications: updates.certifications || [],
            defaultLocationName: updates.defaultLocationName,
            defaultRadius: updates.defaultRadius,
            preferredShiftType: updates.preferredShiftType,
          })
          .where(eq(users.id, userId))
          .returning();

        // Delete existing user specialties
        await tx
          .delete(userSpecialties)
          .where(eq(userSpecialties.userId, userId));

        // Insert new user specialties
        if (specialtyIds.length > 0) {
          await tx
            .insert(userSpecialties)
            .values(
              specialtyIds.map(specialtyId => ({
                userId,
                specialtyId,
                createdAt: new Date(),
                updatedAt: new Date()
              }))
            );
        }

        // Get the profession name for the response
        let professionName = null;
        if (updatedUser.professionId) {
          const [profession] = await tx
            .select()
            .from(professions)
            .where(eq(professions.id, updatedUser.professionId))
            .limit(1);

          if (profession) {
            professionName = profession.name;
          }
        }

        // Get updated specialties for response
        const updatedSpecialties = await tx
          .select({
            id: specialties.id,
            name: specialties.name,
          })
          .from(userSpecialties)
          .innerJoin(
            specialties,
            eq(userSpecialties.specialtyId, specialties.id)
          )
          .where(eq(userSpecialties.userId, userId));

        const response = {
          ...updatedUser,
          profession: professionName,
          specialties: updatedSpecialties,
          specialtyIds: updatedSpecialties.map(s => s.id)
        };

        console.log('Profile updated successfully:', response);
        res.json(response);
      });
    } catch (error) {
      console.error('Profile update error:', error);
      res.status(500).send("Failed to update profile");
    }
  });

  // Add a specific endpoint for fetching user specialties
  app.get("/api/user/specialties", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).send("Not logged in");
    }

    try {
      const userId = req.user.id;

      // Get user's specialties with names
      const userSpecialtiesData = await db
        .select({
          id: userSpecialties.specialtyId,
          name: specialties.name,
        })
        .from(userSpecialties)
        .innerJoin(
          specialties,
          eq(userSpecialties.specialtyId, specialties.id)
        )
        .where(eq(userSpecialties.userId, userId));

      res.json(userSpecialtiesData);
    } catch (error) {
      console.error('Error fetching user specialties:', error);
      res.status(500).send("Failed to fetch specialties");
    }
  });

  // Add endpoint to get specialties for a profession
  app.get("/api/professions/:id/specialties", async (req, res) => {
    try {
      const professionId = parseInt(req.params.id);

      // Get specialties for this profession
      const professionSpecialtiesData = await db
        .select({
          id: specialties.id,
          name: specialties.name,
        })
        .from(specialties)
        .innerJoin(
          professionSpecialties,
          eq(specialties.id, professionSpecialties.specialtyId)
        )
        .where(eq(professionSpecialties.professionId, professionId));

      res.json(professionSpecialtiesData);
    } catch (error) {
      console.error('Error fetching profession specialties:', error);
      res.status(500).send("Failed to fetch specialties");
    }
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

      // Get the profession name if professionId exists
      let professionName = null;
      if (user.professionId) {
        const [profession] = await db
          .select()
          .from(professions)
          .where(eq(professions.id, user.professionId))
          .limit(1);

        if (profession) {
          professionName = profession.name;
        }
      }

      const response = {
        ...user,
        profession: professionName,
        specialtyIds: user.specialtyIds || []
      };

      console.log('Returning user data:', response);
      res.json(response);
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).send("Failed to fetch user data");
    }
  });
}