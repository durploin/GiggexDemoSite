import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import { jobs } from "@db/schema";
import { setupAuth } from "./auth";
import { eq } from "drizzle-orm";

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export function registerRoutes(app: Express): Server {
  // Setup authentication routes
  setupAuth(app);

  // Get all jobs without filtering
  app.get("/api/jobs/all", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const allJobs = await db.select().from(jobs);
      console.log(`Returning all ${allJobs.length} jobs`);
      res.json(allJobs);
    } catch (error) {
      console.error('Error in /api/jobs/all:', error);
      res.status(500).json({ 
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get available jobs
  app.get("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);
      const radius = parseFloat(req.query.radius as string);

      if (isNaN(lat) || isNaN(lng) || isNaN(radius)) {
        return res.status(400).json({ 
          error: "Invalid parameters",
          details: { lat, lng, radius }
        });
      }

      console.log(`Searching for jobs within ${radius} miles of ${lat},${lng}`);

      const allJobs = await db.select().from(jobs);
      console.log(`Found ${allJobs.length} total jobs`);

      const filteredJobs = allJobs.filter(job => {
        const distance = calculateDistance(
          lat,
          lng,
          job.location.lat,
          job.location.lng
        );
        return distance <= radius;
      });

      console.log(`Returning ${filteredJobs.length} jobs within radius`);
      res.json(filteredJobs);
    } catch (error) {
      console.error('Error in /api/jobs:', error);
      res.status(500).json({ 
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}