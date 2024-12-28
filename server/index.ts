import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { db } from "@db";
import { users } from "@db/schema";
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
        specialties: ["Emergency", "Critical Care"],
        yearsOfExperience: 5,
        certifications: ["BLS", "ACLS"],
      });
      log("Demo user created successfully");
    } else {
      log("Demo user already exists");
    }
  } catch (error) {
    log(`Error setting up demo user: ${error}`);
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