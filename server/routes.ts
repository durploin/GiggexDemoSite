import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import express from 'express';
import { setupAuth } from "./auth";
import multer from "multer";
import { calculateDistance } from "./utils/distance";
import {
  jobListings,
  users,
  hospitals,
  jobApplications,
  userApplications,
  professions,
  specialties,
  userSpecialties,
  type SelectJobListing
} from "@db/schema";
import { eq, and, ne, desc, inArray, or, isNull, sql } from "drizzle-orm";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

declare global {
  namespace Express {
    interface User {
      id: number;
      role: string;
      hospitalId?: number;
    }
  }
}

export function registerRoutes(app: Express): Server {
  // Setup authentication first
  setupAuth(app);

  // Get current applications
  app.get("/api/applications/current", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'hospital_recruiter';

      const applications = await db
        .select({
          id: jobApplications.id,
          status: jobApplications.status,
          appliedAt: jobApplications.appliedAt,
          updatedAt: jobApplications.updatedAt,
          notes: jobApplications.notes,
          userApplication: {
            id: userApplications.id,
            status: userApplications.status,
            coverLetter: userApplications.coverLetter,
            preferredStartDate: userApplications.preferredStartDate,
            yearsOfExperience: userApplications.yearsOfExperience,
          },
          job: {
            id: jobListings.id,
            title: jobListings.title,
            description: jobListings.description,
            salary: jobListings.salary,
            duration: jobListings.duration,
            requirements: jobListings.requirements,
            status: jobListings.status,
            shiftType: jobListings.shiftType,
            startDate: jobListings.startDate,
            endDate: jobListings.endDate,
            postedAt: jobListings.postedAt,
            hospital: {
              id: hospitals.id,
              name: hospitals.name,
              location: hospitals.location,
              specialties: hospitals.specialties,
              departments: hospitals.departments
            },
            specialty: {
              id: specialties.id,
              name: specialties.name
            }
          }
        })
        .from(jobApplications)
        .innerJoin(userApplications, eq(jobApplications.userApplicationId, userApplications.id))
        .innerJoin(jobListings, eq(jobApplications.jobId, jobListings.id))
        .leftJoin(hospitals, eq(jobListings.hospitalId, hospitals.id))
        .leftJoin(specialties, eq(jobListings.specialty_id, specialties.id))
        .where(
          isAdmin
            ? eq(jobListings.hospitalId, req.user.hospitalId!)
            : eq(userApplications.userId, req.user.id)
        )
        .orderBy(desc(jobApplications.updatedAt));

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

      console.log(`Attempting to apply for job ID: ${jobId}`);

      // Check if job exists and is open
      const job = await db.select()
        .from(jobListings)
        .where(and(
          eq(jobListings.id, jobId),
          eq(jobListings.status, 'open')
        ))
        .limit(1);

      if (!job || job.length === 0) {
        console.log(`Job not found or not available: ${jobId}`);
        return res.status(404).json({
          error: "Job not found or no longer available",
          details: `Job ID ${jobId} does not exist or is not open for applications`
        });
      }

      // Check if user has already applied
      const existingApplication = await db
        .select()
        .from(jobApplications)
        .innerJoin(userApplications, eq(jobApplications.userApplicationId, userApplications.id))
        .where(and(
          eq(jobApplications.jobId, jobId),
          eq(userApplications.userId, req.user.id),
          ne(jobApplications.status, 'withdrawn')
        ))
        .limit(1);

      if (existingApplication && existingApplication.length > 0) {
        return res.status(400).json({ error: "You have already applied for this job" });
      }

      // Start a transaction to create both user application and job application
      const { coverLetter, preferredStartDate, yearsOfExperience } = req.body;

      const result = await db.transaction(async (tx) => {
        // Create user application first
        const [userApp] = await tx
          .insert(userApplications)
          .values({
            userId: req.user.id,
            status: 'pending',
            coverLetter,
            preferredStartDate: preferredStartDate ? new Date(preferredStartDate) : null,
            yearsOfExperience: yearsOfExperience || null,
            createdAt: new Date(),
            updatedAt: new Date(),
          })
          .returning();

        // Create job application linked to user application
        const [jobApp] = await tx
          .insert(jobApplications)
          .values({
            userApplicationId: userApp.id,
            jobId,
            status: 'pending',
            appliedAt: new Date(),
            updatedAt: new Date(),
          })
          .returning();

        return { userApp, jobApp };
      });

      console.log(`Successfully created application for job ${jobId}`);

      res.json({
        success: true,
        message: "Application submitted successfully",
        application: result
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

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}
