import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { db } from "@db";
import { users, jobs } from "@db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcrypt";

const app = express();

// Add logging for startup process
log("Starting server initialization...");

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

const MEDICAL_SPECIALTIES = [
    "Critical Care",
    "Emergency",
    "Surgery",
    "Pediatrics",
    "Cardiology",
    "Oncology",
    "Labor & Delivery",
    "Neurology",
    "Trauma",
    "General Medicine"
  ];

async function setupDemoUser() {
    try {
      log("Checking for demo user...");
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.username, "demo"))
        .limit(1);

      if (!existingUser) {
        log("Creating demo user...");
        const hashedPassword = await bcrypt.hash("1234", 10);
        await db.insert(users).values({
          username: "demo",
          password: hashedPassword,
          email: "demo@example.com",
          fullName: "Demo User",
          specialties: MEDICAL_SPECIALTIES,
          yearsOfExperience: 5,
          certifications: ["BLS", "ACLS"],
          defaultLocation: { lat: 40.7128, lng: -74.0060 }, // NYC
          defaultLocationName: "New York City",
          defaultRadius: 50,
        });
        log("Demo user created successfully");
      } else {
        // Update existing demo user to have all specialties
        await db
          .update(users)
          .set({
            specialties: MEDICAL_SPECIALTIES,
          })
          .where(eq(users.id, existingUser.id));
        log("Demo user updated with all specialties");
      }
    } catch (error) {
      log(`Error setting up demo user: ${error}`);
      throw error;
    }
  }

async function setupSampleJobs() {
  try {
    log("Checking for existing jobs...");
    const existingJobs = await db.select().from(jobs);

    if (existingJobs.length === 0) {
      log("Creating sample jobs...");

      const sampleJobs = [
        // New York City Hospitals (2 hospitals)
        {
          title: "Emergency Room Nurse",
          hospital: "Mount Sinai Hospital",
          description: "Level I Trauma Center seeking experienced ER nurse",
          location: { lat: 40.7900, lng: -73.9527 },
          salary: 2800,
          duration: "13 weeks",
          specialty: "Emergency",
          requirements: "3+ years ER experience, BLS, ACLS",
        },
        {
          title: "ICU Nurse",
          hospital: "NYU Langone Medical Center",
          description: "Join our world-class ICU team",
          location: { lat: 40.7421, lng: -73.9739 },
          salary: 3000,
          duration: "13 weeks",
          specialty: "Critical Care",
          requirements: "2+ years ICU experience",
        },
        // Boston Hospital
        {
          title: "Pediatric Nurse",
          hospital: "Boston Children's Hospital",
          description: "Leading pediatric facility seeking experienced nurse",
          location: { lat: 42.3375, lng: -71.1043 },
          salary: 2900,
          duration: "13 weeks",
          specialty: "Pediatrics",
          requirements: "3+ years pediatric experience",
        },
        // Miami Hospital
        {
          title: "Oncology Nurse",
          hospital: "University of Miami Hospital",
          description: "Join our oncology department",
          location: { lat: 25.7890, lng: -80.2149 },
          salary: 2750,
          duration: "13 weeks",
          specialty: "Oncology",
          requirements: "2+ years oncology experience",
        },
        // Chicago Hospital
        {
          title: "Surgical Nurse",
          hospital: "Northwestern Memorial Hospital",
          description: "Seeking experienced surgical nurse",
          location: { lat: 41.8946, lng: -87.6205 },
          salary: 3100,
          duration: "13 weeks",
          specialty: "Surgery",
          requirements: "3+ years surgical experience",
        },
        // Houston Hospital
        {
          title: "Emergency Room Nurse",
          hospital: "Houston Methodist Hospital",
          description: "Level I Trauma Center position",
          location: { lat: 29.7070, lng: -95.4008 },
          salary: 2700,
          duration: "13 weeks",
          specialty: "Emergency",
          requirements: "2+ years ER experience",
        },
        // Denver Hospital
        {
          title: "Critical Care Nurse",
          hospital: "UCHealth University of Colorado Hospital",
          description: "Join our ICU team",
          location: { lat: 39.7446, lng: -104.8378 },
          salary: 2950,
          duration: "13 weeks",
          specialty: "Critical Care",
          requirements: "3+ years ICU experience",
        },
        // Seattle Hospital
        {
          title: "Pediatric ICU Nurse",
          hospital: "Seattle Children's Hospital",
          description: "Pediatric ICU position available",
          location: { lat: 47.6632, lng: -122.2833 },
          salary: 3200,
          duration: "13 weeks",
          specialty: "Pediatrics",
          requirements: "3+ years PICU experience",
        },
        // San Francisco Hospital
        {
          title: "Oncology Nurse",
          hospital: "UCSF Medical Center",
          description: "Join our renowned cancer center",
          location: { lat: 37.7629, lng: -122.4577 },
          salary: 3400,
          duration: "13 weeks",
          specialty: "Oncology",
          requirements: "2+ years oncology experience",
        },
        // Los Angeles Hospital
        {
          title: "Surgical Nurse",
          hospital: "Cedars-Sinai Medical Center",
          description: "Seeking experienced surgical nurse",
          location: { lat: 34.0758, lng: -118.3804 },
          salary: 3300,
          duration: "13 weeks",
          specialty: "Surgery",
          requirements: "3+ years surgical experience",
        },
      ];

      await db.insert(jobs).values(sampleJobs);
      log(`Created ${sampleJobs.length} sample jobs`);
    } else {
      log(`Found ${existingJobs.length} existing jobs`);
    }
  } catch (error) {
    log(`Error setting up sample jobs: ${error}`);
    throw error;
  }
}

(async () => {
  try {
    // Test database connection before proceeding
    log("Testing database connection...");
    await db.select().from(users).limit(1);
    log("Database connection successful");

    log("Setting up demo user...");
    await setupDemoUser();

    log("Setting up sample jobs...");
    await setupSampleJobs();

    log("Setting up routes...");
    const server = registerRoutes(app);

    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      log(`Error handler caught: ${message}`);
      res.status(status).json({ message });
      throw err;
    });

    if (app.get("env") === "development") {
      log("Setting up Vite for development...");
      await setupVite(app, server);
    } else {
      log("Setting up static serving for production...");
      serveStatic(app);
    }

    // ALWAYS serve the app on port 5000
    // this serves both the API and the client
    const PORT = 5000;
    server.listen(PORT, "0.0.0.0", () => {
      log(`Server started successfully on port ${PORT}`);
    }).on('error', (error: any) => {
      log(`Failed to start server: ${error.message}`);
      process.exit(1);
    });
  } catch (error) {
    log(`Critical error during startup: ${error}`);
    process.exit(1);
  }
})();