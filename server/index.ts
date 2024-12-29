import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { db } from "@db";
import { users, jobs, type InsertJob } from "@db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcrypt";

const app = express();

// Add logging for startup process
log("Starting server initialization...");

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Add request logging middleware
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
  "General Medicine",
  "Anesthesia",
  "Orthopedics"
];

const HOSPITALS = [
  {
    name: "Mount Sinai Hospital",
    location: { lat: 40.7900, lng: -73.9527 },
    city: "New York",
  },
  {
    name: "NYU Langone Medical Center",
    location: { lat: 40.7421, lng: -73.9739 },
    city: "New York",
  },
  {
    name: "Boston Children's Hospital",
    location: { lat: 42.3375, lng: -71.1043 },
    city: "Boston",
  },
  {
    name: "University of Miami Hospital",
    location: { lat: 25.7890, lng: -80.2149 },
    city: "Miami",
  },
  {
    name: "Northwestern Memorial Hospital",
    location: { lat: 41.8946, lng: -87.6205 },
    city: "Chicago",
  },
  {
    name: "Houston Methodist Hospital",
    location: { lat: 29.7070, lng: -95.4008 },
    city: "Houston",
  },
  {
    name: "UCHealth University of Colorado Hospital",
    location: { lat: 39.7446, lng: -104.8378 },
    city: "Denver",
  },
  {
    name: "Seattle Children's Hospital",
    location: { lat: 47.6632, lng: -122.2833 },
    city: "Seattle",
  },
  {
    name: "UCSF Medical Center",
    location: { lat: 37.7629, lng: -122.4577 },
    city: "San Francisco",
  },
  {
    name: "Cedars-Sinai Medical Center",
    location: { lat: 34.0758, lng: -118.3804 },
    city: "Los Angeles",
  },
  // Added Philadelphia hospitals
  {
    name: "Hospital of the University of Pennsylvania",
    location: { lat: 39.9496, lng: -75.1927 },
    city: "Philadelphia",
  },
  {
    name: "Thomas Jefferson University Hospital",
    location: { lat: 39.9489, lng: -75.1566 },
    city: "Philadelphia",
  },
  // Added 5 new cities
  {
    name: "Mayo Clinic",
    location: { lat: 44.0225, lng: -92.4669 },
    city: "Rochester",
  },
  {
    name: "Vanderbilt University Medical Center",
    location: { lat: 36.1447, lng: -86.8027 },
    city: "Nashville",
  },
  {
    name: "Cleveland Clinic",
    location: { lat: 41.5024, lng: -81.6210 },
    city: "Cleveland",
  },
  {
    name: "Johns Hopkins Hospital",
    location: { lat: 39.2964, lng: -76.5926 },
    city: "Baltimore",
  },
  {
    name: "Massachusetts General Hospital",
    location: { lat: 42.3626, lng: -71.0686 },
    city: "Boston",
  }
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
        specialties: MEDICAL_SPECIALTIES as string[],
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
          specialties: MEDICAL_SPECIALTIES as string[],
        })
        .where(eq(users.id, existingUser.id));
      log("Demo user updated with all specialties");
    }
  } catch (error) {
    log(`Error setting up demo user: ${error}`);
    throw error;
  }
}

function generateSampleJobs(): InsertJob[] {
  const sampleJobs: InsertJob[] = [];
  const durations = ["13 weeks", "26 weeks", "8 weeks", "16 weeks"];
  const shifts = ["Day", "Night", "Evening", "Rotating"];
  const departments = ["Main", "ICU", "ER", "Surgical Unit", "Outpatient", "Specialty Unit"];

  // Generate multiple jobs for each hospital
  HOSPITALS.forEach(hospital => {
    // Create jobs for each specialty
    MEDICAL_SPECIALTIES.forEach(specialty => {
      // Create more positions for Anesthesia
      const numPositions = specialty === "Anesthesia"
        ? 6 + Math.floor(Math.random() * 3) // 6-8 positions for Anesthesia
        : 3 + Math.floor(Math.random() * 3); // 3-5 positions for other specialties

      for (let i = 0; i < numPositions; i++) {
        const baseRate = specialty === "Anesthesia"
          ? 3500 + Math.floor(Math.random() * 2000) // $3500-$5500 for Anesthesia
          : 2500 + Math.floor(Math.random() * 1500); // $2500-$4000 for others

        const duration = durations[Math.floor(Math.random() * durations.length)];
        const shift = shifts[Math.floor(Math.random() * shifts.length)];
        const department = departments[Math.floor(Math.random() * departments.length)];

        const title = specialty === "Critical Care" ? "ICU Nurse" :
                     specialty === "Emergency" ? "ER Nurse" :
                     `${specialty} Nurse`;

        const position: InsertJob = {
          title: `${title} - ${shift} Shift`,
          hospital: hospital.name,
          description: `Join our ${department} team as a ${title}. We're seeking experienced professionals for our ${shift.toLowerCase()} shift position.`,
          location: hospital.location,
          salary: baseRate.toString(), // Convert to string for PostgreSQL numeric
          duration: duration,
          specialty: specialty,
          requirements: `2+ years ${specialty} experience, Active RN License, BLS/ACLS Certification${specialty === "Anesthesia" ? ", CRNA Certification" : ""}`,
          postedAt: new Date(),
        };

        sampleJobs.push(position);
      }
    });
  });

  return sampleJobs;
}

async function setupSampleJobs() {
  try {
    log("Checking for existing jobs...");
    const existingJobs = await db.select().from(jobs);

    if (existingJobs.length === 0) {
      log("Creating sample jobs...");
      const sampleJobs = generateSampleJobs();

      // Insert jobs in batches to avoid potential limitations
      const BATCH_SIZE = 50;
      for (let i = 0; i < sampleJobs.length; i += BATCH_SIZE) {
        const batch = sampleJobs.slice(i, i + BATCH_SIZE);
        await db.insert(jobs).values(batch);
        log(`Inserted batch of ${batch.length} jobs`);
      }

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

    // Try ports in sequence until one works
    const tryPort = async (port: number): Promise<number> => {
      try {
        await new Promise((resolve, reject) => {
          const testServer = server.listen(port, "0.0.0.0", resolve)
            .once('error', (err: any) => {
              if (err.code === 'EADDRINUSE') {
                log(`Port ${port} is busy, trying next port...`);
                testServer.close();
                resolve(tryPort(port + 1));
              } else {
                reject(err);
              }
            });
        });
        return port;
      } catch (error) {
        if (port >= 5010) {
          throw new Error('No available ports found');
        }
        return tryPort(port + 1);
      }
    };

    const PORT = 5000;
    const finalPort = await tryPort(PORT);
    log(`Server started successfully on port ${finalPort}`);
  } catch (error) {
    log(`Critical error during startup: ${error}`);
    process.exit(1);
  }
})();