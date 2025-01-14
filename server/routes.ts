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
  professions,
  specialties,
  userSpecialties,
  type SelectJobListing,
  userApplications,
  applicationStatusEnum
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

  // Get user profile
  app.get("/api/user/profile", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [user] = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          fullName: users.fullName,
          professionId: users.professionId,
          yearsOfExperience: users.yearsOfExperience,
          certifications: users.certifications,
          defaultLocationName: users.defaultLocationName,
          defaultRadius: users.defaultRadius,
          preferredShiftType: users.preferredShiftType,
          role: users.role,
        })
        .from(users)
        .where(eq(users.id, req.user.id))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Get user's specialties with full specialty information
      const userSpecialtiesList = await db
        .select({
          id: specialties.id,
          name: specialties.name,
        })
        .from(userSpecialties)
        .innerJoin(specialties, eq(userSpecialties.specialtyId, specialties.id))
        .where(eq(userSpecialties.userId, req.user.id));

      res.json({
        ...user,
        specialties: userSpecialtiesList
      });
    } catch (error) {
      console.error('Error fetching user profile:', error);
      res.status(500).json({
        error: "Failed to fetch user profile",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get current applications with the new schema
  app.get("/api/applications/current", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'hospital_recruiter';

      const applications = await db
        .select({
          jobApplication: {
            id: jobApplications.id,
            status: jobApplications.status,
            notes: jobApplications.notes,
            appliedAt: jobApplications.appliedAt,
            updatedAt: jobApplications.updatedAt,
          },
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
          },
          hospital: {
            id: hospitals.id,
            name: hospitals.name,
            location: hospitals.location,
          }
        })
        .from(jobApplications)
        .innerJoin(userApplications, eq(jobApplications.userApplicationId, userApplications.id))
        .innerJoin(jobListings, eq(jobApplications.jobId, jobListings.id))
        .innerJoin(hospitals, eq(jobListings.hospitalId, hospitals.id))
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

      // Check if job exists and is open
      const job = await db.select()
        .from(jobListings)
        .where(and(
          eq(jobListings.id, jobId),
          eq(jobListings.status, 'open')
        ))
        .limit(1);

      if (!job || job.length === 0) {
        return res.status(404).json({ error: "Job not found or no longer available" });
      }

      // Extract application data from request
      const { coverLetter, preferredStartDate, yearsOfExperience } = req.body;

      // Check if user has already applied
      const existingApplication = await db.select()
        .from(userApplications)
        .innerJoin(jobApplications, eq(jobApplications.userApplicationId, userApplications.id))
        .where(and(
          eq(userApplications.userId, req.user.id),
          eq(jobApplications.jobId, jobId)
        ))
        .limit(1);

      if (existingApplication && existingApplication.length > 0) {
        return res.status(400).json({ error: "You have already applied for this job" });
      }

      // Create user application
      const [userApplication] = await db
        .insert(userApplications)
        .values({
          userId: req.user.id,
          status: 'pending',
          coverLetter: coverLetter || null,
          preferredStartDate: preferredStartDate ? new Date(preferredStartDate) : null,
          yearsOfExperience: yearsOfExperience || null,
        })
        .returning();

      // Create job application
      const [jobApplication] = await db
        .insert(jobApplications)
        .values({
          userApplicationId: userApplication.id,
          jobId,
          status: 'pending',
        })
        .returning();

      res.json({
        success: true,
        message: "Application submitted successfully",
        application: {
          ...jobApplication,
          userApplication
        }
      });

    } catch (error) {
      console.error('Error submitting application:', error);
      res.status(500).json({
        error: "Failed to submit application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}