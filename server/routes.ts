import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import { jobs, favoriteJobs, jobApplications, insertJobApplicationSchema } from "@db/schema";
import { setupAuth } from "./auth";
import { eq, and } from "drizzle-orm";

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

  // Save a job as favorite
  app.post("/api/jobs/:jobId/favorite", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const jobId = parseInt(req.params.jobId);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }

      const [existing] = await db
        .select()
        .from(favoriteJobs)
        .where(
          and(
            eq(favoriteJobs.userId, req.user.id),
            eq(favoriteJobs.jobId, jobId)
          )
        )
        .limit(1);

      if (existing) {
        return res.status(400).json({ error: "Job already favorited" });
      }

      const [favorite] = await db
        .insert(favoriteJobs)
        .values({
          userId: req.user.id,
          jobId: jobId,
        })
        .returning();

      res.json(favorite);
    } catch (error) {
      console.error('Error in favorite job:', error);
      res.status(500).json({ error: "Failed to favorite job" });
    }
  });

  // Remove a job from favorites
  app.delete("/api/jobs/:jobId/favorite", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const jobId = parseInt(req.params.jobId);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }

      await db
        .delete(favoriteJobs)
        .where(
          and(
            eq(favoriteJobs.userId, req.user.id),
            eq(favoriteJobs.jobId, jobId)
          )
        );

      res.json({ success: true });
    } catch (error) {
      console.error('Error removing favorite:', error);
      res.status(500).json({ error: "Failed to remove favorite" });
    }
  });

  // Get user's favorite jobs
  app.get("/api/jobs/favorites", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const favorites = await db
        .select({
          id: jobs.id,
          title: jobs.title,
          hospital: jobs.hospital,
          description: jobs.description,
          location: jobs.location,
          salary: jobs.salary,
          duration: jobs.duration,
          specialty: jobs.specialty,
          requirements: jobs.requirements,
          postedAt: jobs.postedAt,
          favoriteId: favoriteJobs.id,
        })
        .from(favoriteJobs)
        .innerJoin(jobs, eq(jobs.id, favoriteJobs.jobId))
        .where(eq(favoriteJobs.userId, req.user.id));

      res.json(favorites);
    } catch (error) {
      console.error('Error fetching favorites:', error);
      res.status(500).json({ error: "Failed to fetch favorites" });
    }
  });

  // Apply for a job
  app.post("/api/jobs/:jobId/apply", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const jobId = parseInt(req.params.jobId);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }

      // Check if user has already applied
      const [existing] = await db
        .select()
        .from(jobApplications)
        .where(
          and(
            eq(jobApplications.userId, req.user.id),
            eq(jobApplications.jobId, jobId)
          )
        )
        .limit(1);

      if (existing) {
        return res.status(400).json({ error: "Already applied to this job" });
      }

      // Create new application
      const [application] = await db
        .insert(jobApplications)
        .values({
          userId: req.user.id,
          jobId: jobId,
          notes: req.body.notes,
        })
        .returning();

      res.json(application);
    } catch (error) {
      console.error('Error in job application:', error);
      res.status(500).json({ error: "Failed to submit application" });
    }
  });

  // Get user's job applications
  app.get("/api/applications", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const applications = await db
        .select({
          id: jobApplications.id,
          status: jobApplications.status,
          notes: jobApplications.notes,
          appliedAt: jobApplications.appliedAt,
          updatedAt: jobApplications.updatedAt,
          job: jobs,
        })
        .from(jobApplications)
        .innerJoin(jobs, eq(jobs.id, jobApplications.jobId))
        .where(eq(jobApplications.userId, req.user.id))
        .orderBy(jobApplications.updatedAt);

      res.json(applications);
    } catch (error) {
      console.error('Error fetching applications:', error);
      res.status(500).json({ error: "Failed to fetch applications" });
    }
  });

  // Update application status
  app.patch("/api/applications/:applicationId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const applicationId = parseInt(req.params.applicationId);
      if (isNaN(applicationId)) {
        return res.status(400).json({ error: "Invalid application ID" });
      }

      // Validate status
      const status = req.body.status;
      if (!["applied", "interviewing", "accepted", "rejected"].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }

      // Update application
      const [application] = await db
        .update(jobApplications)
        .set({ 
          status,
          notes: req.body.notes,
          updatedAt: new Date()
        })
        .where(
          and(
            eq(jobApplications.id, applicationId),
            eq(jobApplications.userId, req.user.id)
          )
        )
        .returning();

      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }

      res.json(application);
    } catch (error) {
      console.error('Error updating application:', error);
      res.status(500).json({ error: "Failed to update application" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}