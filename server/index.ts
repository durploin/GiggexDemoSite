import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { createServer } from "http";

const app = express();

// Basic middleware setup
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

// Start the server with port retry logic
(async () => {
  try {
    const server = createServer(app);
    const basePort = 5000;
    let currentPort = basePort;
    let maxRetries = 10;
    let started = false;

    // Global error handler
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      console.error('Server Error:', err);
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      log(`Error: ${message}`);
      res.status(status).json({ message });
    });

    // Register routes and setup Vite/static serving
    registerRoutes(app);
    if (app.get("env") === "development") {
      await setupVite(app, server);
    } else {
      serveStatic(app);
    }

    // Try starting the server with port retry
    while (!started && maxRetries > 0) {
      try {
        await new Promise<void>((resolve, reject) => {
          server.once('error', (err: any) => {
            if (err.code === 'EADDRINUSE') {
              log(`Port ${currentPort} in use, trying next port`);
              currentPort++;
              maxRetries--;
              resolve();
            } else {
              reject(err);
            }
          });

          server.listen(currentPort, "0.0.0.0", () => {
            log(`Server started successfully on port ${currentPort}`);
            started = true;
            resolve();
          });
        });
      } catch (err) {
        console.error('Server startup error:', err);
        if (maxRetries <= 0) {
          throw new Error('Failed to find available port after maximum retries');
        }
      }
    }

    if (!started) {
      throw new Error('Failed to start server after maximum retries');
    }
  } catch (err) {
    console.error('Fatal server error:', err);
    process.exit(1);
  }
})();