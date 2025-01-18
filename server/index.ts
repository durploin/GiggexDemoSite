import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { exec } from "child_process";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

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

// Function to check if port is in use
const isPortInUse = (port: number): Promise<boolean> => {
  return new Promise((resolve) => {
    const server = createServer()
      .once('error', () => resolve(true))
      .once('listening', () => {
        server.close();
        resolve(false);
      })
      .listen(port);
  });
};

// Function to kill existing process on port
const killProcessOnPort = async (port: number): Promise<void> => {
  return new Promise((resolve, reject) => {
    exec(`lsof -i :${port} -t | xargs kill -9`, (error) => {
      if (error && error.code !== 1) {
        console.warn('No process found on port or error killing process:', error);
      }
      resolve();
    });
  });
};

(async () => {
  try {
    const PORT = process.env.PORT || 5000;

    // Check if port is in use and kill process if needed
    const portInUse = await isPortInUse(PORT);
    if (portInUse) {
      log(`Port ${PORT} is in use. Attempting to kill existing process...`);
      await killProcessOnPort(PORT);
      // Wait a moment for the port to be released
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // Register routes first
    registerRoutes(app);

    // Create server after routes are registered
    const server = createServer(app);

    // Global error handler
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      console.error('Server Error:', err);
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      log(`Error: ${message}`);
      res.status(status).json({ message });
    });

    // Setup Vite/static serving
    if (app.get("env") === "development") {
      await setupVite(app, server);
    } else {
      serveStatic(app);
    }

    // Start server with proper error handling
    server.listen(PORT, () => {
      log(`Server is running on port ${PORT}`);
      log(`Health check available at http://0.0.0.0:${PORT}/health`);
    }).on('error', async (error: any) => {
      if (error.code === 'EADDRINUSE') {
        log(`Port ${PORT} is still in use after cleanup attempt. Please check manually.`);
        process.exit(1);
      } else {
        console.error('Server error:', error);
        process.exit(1);
      }
    });

    // Cleanup on process termination
    const cleanup = async () => {
      log('Cleaning up...');
      await killProcessOnPort(PORT);
      process.exit(0);
    };

    process.on('SIGTERM', cleanup);
    process.on('SIGINT', cleanup);

  } catch (err) {
    console.error('Fatal server error:', err);
    process.exit(1);
  }
})();