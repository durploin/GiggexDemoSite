import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import express from 'express';
import path from 'path';
import { setupAuth } from "./auth";
import multer from "multer";
import { v4 as uuidv4 } from 'uuid';
import { calculateDistance } from "./utils/distance";
import {
  jobListings,
  users,
  hospitals,
  jobApplications
} from "@db/schema";
import { eq, sql, ne, and, desc, or, inArray } from "drizzle-orm";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

export function registerRoutes(app: Express): Server {
  // Setup authentication first
  setupAuth(app);

  // Get available cities
  app.get("/api/cities", async (req, res) => {
    try {
      // Since we removed the cities table, return a static list of cities
      const availableCities = [
        { id: 1, name: 'San Francisco', location: { lat: 37.7749, lng: -122.4194 } },
        { id: 2, name: 'Los Angeles', location: { lat: 34.0522, lng: -118.2437 } },
        { id: 3, name: 'New York', location: { lat: 40.7128, lng: -74.0060 } }
      ];

      res.json(availableCities);
    } catch (error) {
      console.error('Error fetching cities:', error);
      res.status(500).json({
        error: "Failed to fetch cities",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update the GET /api/jobs route section
  app.get("/api/jobs", async (req, res) => {
    try {
      const { lat, lng, radius = 50, hospitalId } = req.query;

      // If only hospitalId is provided, get jobs from that hospital
      if (hospitalId && hospitalId !== "all") {
        const hospitalJobs = await db.query.jobListings.findMany({
          where: and(
            eq(jobListings.hospitalId, parseInt(hospitalId as string)),
            eq(jobListings.status, 'open')
          ),
          with: {
            hospital: true,
            applications: {
              with: {
                user: {
                  columns: {
                    id: true,
                    username: true,
                    role: true
                  }
                }
              }
            }
          },
          orderBy: [desc(jobListings.postedAt)]
        });

        return res.json(hospitalJobs);
      }

      // Default: return all jobs with applications if no search parameters
      console.log('Fetching all jobs with applications');
      const allJobs = await db.query.jobListings.findMany({
        where: eq(jobListings.status, 'open'),
        with: {
          hospital: true,
          applications: {
            with: {
              user: {
                columns: {
                  id: true,
                  username: true,
                  role: true
                }
              }
            }
          }
        },
        orderBy: [desc(jobListings.postedAt)]
      });

      return res.json(allJobs);

    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update POST /api/jobs to use jobListings
  app.post("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      const { title, description, salary, duration, specialty, requirements } = req.body;

      // Create the job listing
      const [newJob] = await db.insert(jobListings)
        .values({
          title,
          description,
          salary,
          duration,
          specialty,
          requirements,
          hospitalId: req.user.hospitalId!,
          status: 'open',
          shiftType: 'day', // Default to day shift
          postedBy: req.user.id,
          postedAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      res.json(newJob);
    } catch (error) {
      console.error('Error creating job:', error);
      res.status(500).json({
        error: "Failed to create job",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update job application endpoint to use jobListings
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
        return res.status(404).json({ error: "Job not found or not open" });
      }

      // Check if user has already applied
      const existingApplication = await db.query.jobApplications.findFirst({
        where: and(
          eq(jobApplications.jobListingId, jobId),
          eq(jobApplications.userId, req.user!.id),
          ne(jobApplications.status, 'withdrawn')
        ),
      });

      if (existingApplication) {
        return res.status(400).json({ error: "You have already applied for this job" });
      }

      // Create new application
      const { coverLetter } = req.body;
      const [application] = await db.insert(jobApplications)
        .values({
          jobListingId: jobId,
          userId: req.user!.id,
          status: 'pending',
          coverLetter,
          appliedAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      res.json({
        success: true,
        message: "Application submitted successfully",
        application
      });

    } catch (error) {
      console.error('Error submitting application:', error);
      res.status(500).json({
        success: false,
        error: "Failed to submit application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get current user's applications
  app.get("/api/applications/current", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'hospital_recruiter';

      // Using the exact query structure that works
      const applications = await db
        .select({
          applicationId: jobApplications.id,
          userId: jobApplications.userId,
          jobId: jobApplications.jobListingId,
          status: jobApplications.status,
          appliedAt: jobApplications.appliedAt,
          updatedAt: jobApplications.updatedAt,
          coverLetter: jobApplications.coverLetter,
          hospitalId: jobListings.hospitalId,
          jobTitle: jobListings.title,
          jobDescription: jobListings.description
        })
        .from(jobApplications)
        .innerJoin(
          jobListings,
          eq(jobApplications.jobListingId, jobListings.id)
        )
        .where(
          isAdmin
            ? eq(jobListings.hospitalId, req.user.hospitalId!) // For admin: show applications for their hospital
            : eq(jobApplications.userId, req.user.id)           // For users: show their own applications
        )
        .orderBy(desc(jobApplications.updatedAt));

      // Include applicant details for admin view
      const applicationsWithUsers = await Promise.all(
        applications.map(async (app) => {
          const [user] = await db
            .select({
              id: users.id,
              username: users.username,
              role: users.role
            })
            .from(users)
            .where(eq(users.id, app.userId))
            .limit(1);

          return {
            id: app.applicationId,
            status: app.status,
            appliedAt: app.appliedAt,
            updatedAt: app.updatedAt,
            coverLetter: app.coverLetter,
            jobId: app.jobId,
            applicant: isAdmin ? user : undefined,
            job: {
              id: app.jobId,
              title: app.jobTitle,
              description: app.jobDescription,
              hospital: {
                id: app.hospitalId
              }
            }
          };
        })
      );

      res.json(applicationsWithUsers);
    } catch (error) {
      console.error('Error fetching applications:', error);
      res.status(500).json({
        error: "Failed to fetch applications",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add withdrawal endpoint for applications
  app.post("/api/applications/:applicationId/withdraw", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const applicationId = parseInt(req.params.applicationId);
      if (isNaN(applicationId)) {
        return res.status(400).json({ error: "Invalid application ID" });
      }

      // Get the application and verify ownership
      const application = await db.query.jobApplications.findFirst({
        where: eq(jobApplications.id, applicationId),
      });

      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }

      if (application.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to withdraw this application" });
      }

      // Update the application status to withdrawn
      const [updatedApplication] = await db
        .update(jobApplications)
        .set({
          status: 'withdrawn',
          updatedAt: new Date(),
        })
        .where(eq(jobApplications.id, applicationId))
        .returning();

      return res.json(updatedApplication);
    } catch (error) {
      console.error('Error withdrawing application:', error);
      return res.status(500).json({
        error: "Failed to withdraw application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}