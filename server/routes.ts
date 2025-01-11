import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import express from 'express';
import { setupAuth } from "./auth";
import {
  jobListings,
  userApplications,
  jobApplications,
  hospitals,
  specialties,
  type SelectJobListing,
  type SelectUserApplication,
  type SelectJobApplication,
} from "@db/schema";
import { eq, and, ne, desc, isNull } from "drizzle-orm";

export function registerRoutes(app: Express): Server {
  // Setup authentication first
  setupAuth(app);

  // Get available jobs from job_listings table
  app.get("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const listings = await db.query.jobListings.findMany({
        columns: {
          id: true,
          title: true,
          description: true,
          salary: true,
          duration: true,
          requirements: true,
          status: true,
          shiftType: true,
          postedAt: true,
        },
        with: {
          hospital: {
            columns: {
              id: true,
              name: true,
              location: true,
            }
          },
          specialty: {
            columns: {
              id: true,
              name: true,
            }
          },
          jobApplications: {
            columns: {
              id: true,
              status: true,
            },
          },
        },
        orderBy: [desc(jobListings.postedAt)],
      });

      res.json(listings);
    } catch (error) {
      console.error('Error fetching job listings:', error);
      res.status(500).json({
        error: "Failed to fetch job listings",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get current applications
  app.get("/api/applications/current", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userApps = await db.query.userApplications.findMany({
        where: eq(userApplications.userId, req.user.id),
        with: {
          jobApplications: {
            with: {
              jobListing: {
                columns: {
                  id: true,
                  title: true,
                  description: true,
                  salary: true,
                  duration: true,
                  requirements: true,
                  status: true,
                  shiftType: true,
                  postedAt: true,
                },
                with: {
                  hospital: {
                    columns: {
                      id: true,
                      name: true,
                      location: true,
                    }
                  },
                  specialty: {
                    columns: {
                      id: true,
                      name: true,
                    }
                  },
                },
              },
            },
          },
        },
        orderBy: [desc(userApplications.updatedAt)],
      });

      // Format response to match expected structure
      const applications = userApps.flatMap(userApp => 
        userApp.jobApplications.map(jobApp => ({
          id: jobApp.id,
          status: jobApp.status,
          appliedAt: jobApp.appliedAt,
          updatedAt: jobApp.updatedAt,
          notes: jobApp.notes,
          userApplication: {
            id: userApp.id,
            status: userApp.status,
            coverLetter: userApp.coverLetter,
            preferredStartDate: userApp.preferredStartDate,
            yearsOfExperience: userApp.yearsOfExperience,
          },
          job: jobApp.jobListing,
        }))
      );

      res.json(applications);
    } catch (error) {
      console.error('Error fetching applications:', error);
      res.status(500).json({
        error: "Failed to fetch applications",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Submit job application
  app.post("/api/jobs/:jobId/apply", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const jobId = parseInt(req.params.jobId);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }

      // Check if job exists and is open
      const job = await db.query.jobListings.findFirst({
        where: and(
          eq(jobListings.id, jobId),
          eq(jobListings.status, 'open')
        ),
      });

      if (!job) {
        return res.status(404).json({
          error: "Job listing not found or no longer available"
        });
      }

      // Check if user has already applied
      const existingApplication = await db.query.userApplications.findFirst({
        where: eq(userApplications.userId, req.user.id),
        with: {
          jobApplications: {
            where: eq(jobApplications.jobId, jobId),
          },
        },
      });

      if (existingApplication?.jobApplications.length) {
        return res.status(400).json({ error: "You have already applied for this job" });
      }

      // Create application using transaction
      const { coverLetter, preferredStartDate, yearsOfExperience } = req.body;

      const result = await db.transaction(async (tx) => {
        // Create user application first
        const [userApp] = await tx.insert(userApplications)
          .values({
            userId: req.user.id,
            status: 'pending',
            coverLetter: coverLetter || null,
            preferredStartDate: preferredStartDate ? new Date(preferredStartDate) : null,
            yearsOfExperience: yearsOfExperience || null,
          })
          .returning();

        // Create job application linked to user application
        const [jobApp] = await tx.insert(jobApplications)
          .values({
            userApplicationId: userApp.id,
            jobId,
            status: 'pending',
          })
          .returning();

        return { userApp, jobApp };
      });

      res.json({
        success: true,
        message: "Application submitted successfully",
        application: result
      });
    } catch (error) {
      console.error('Error submitting application:', error);
      res.status(500).json({
        error: "Failed to submit application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}