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
  userSpecialties
} from "@db/schema";
import { eq, and, ne, desc, inArray } from "drizzle-orm";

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

      // Get user's specialties
      const userSpecialtiesResult = await db
        .select({
          specialtyId: userSpecialties.specialtyId
        })
        .from(userSpecialties)
        .where(eq(userSpecialties.userId, req.user.id));

      const specialtyIds = userSpecialtiesResult.map(s => s.specialtyId);

      res.json({
        ...user,
        specialtyIds
      });
    } catch (error) {
      console.error('Error fetching user profile:', error);
      res.status(500).json({
        error: "Failed to fetch user profile",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update user profile
  app.put("/api/user/profile", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const {
        email,
        fullName,
        professionId,
        specialtyIds,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultRadius,
        preferredShiftType,
      } = req.body;

      // Update user profile
      const [updatedUser] = await db
        .update(users)
        .set({
          email,
          fullName,
          professionId,
          yearsOfExperience,
          certifications,
          defaultLocationName,
          defaultRadius,
          preferredShiftType,
          updatedAt: new Date()
        })
        .where(eq(users.id, req.user.id))
        .returning();

      // Update specialties
      if (specialtyIds) {
        // Remove existing specialties
        await db
          .delete(userSpecialties)
          .where(eq(userSpecialties.userId, req.user.id));

        // Add new specialties
        if (specialtyIds.length > 0) {
          await db.insert(userSpecialties)
            .values(
              specialtyIds.map(specialtyId => ({
                userId: req.user.id,
                specialtyId
              }))
            );
        }
      }

      // Get updated specialties
      const userSpecialtiesResult = await db
        .select({
          specialtyId: userSpecialties.specialtyId
        })
        .from(userSpecialties)
        .where(eq(userSpecialties.userId, req.user.id));

      const updatedSpecialtyIds = userSpecialtiesResult.map(s => s.specialtyId);

      res.json({
        ...updatedUser,
        specialtyIds: updatedSpecialtyIds
      });

    } catch (error) {
      console.error('Error updating user profile:', error);
      res.status(500).json({
        error: "Failed to update user profile",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get profession specialties
  app.get("/api/professions/:professionId/specialties", async (req, res) => {
    try {
      const professionId = parseInt(req.params.professionId);
      if (isNaN(professionId)) {
        return res.status(400).json({ error: "Invalid profession ID" });
      }

      const specialtiesList = await db
        .select({
          id: specialties.id,
          name: specialties.name
        })
        .from(specialties)
        .where(eq(specialties.professionId, professionId));

      res.json(specialtiesList);
    } catch (error) {
      console.error('Error fetching specialties:', error);
      res.status(500).json({
        error: "Failed to fetch specialties",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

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

  // Update the GET /api/jobs route
  app.get("/api/jobs", async (req, res) => {
    try {
      console.log('GET /api/jobs: Starting to fetch jobs');
      const { lat, lng, radius = 50, hospitalId } = req.query;
      const userLat = lat ? parseFloat(lat as string) : null;
      const userLng = lng ? parseFloat(lng as string) : null;
      const searchRadius = parseInt(radius as string);

      // Query jobs based on hospital ID if provided
      let query = hospitalId && hospitalId !== "all"
        ? await db.query.jobListings.findMany({
            where: eq(jobListings.hospitalId, parseInt(hospitalId as string)),
            with: {
              hospital: true,
            }
          })
        : await db.query.jobListings.findMany({
            with: {
              hospital: true,
            }
          });

      console.log(`GET /api/jobs: Found ${query.length} jobs before location filtering`);

      // Filter jobs by location if coordinates are provided
      if (userLat && userLng) {
        query = query.filter(job => {
          if (!job.hospital?.location) return false;

          const distance = calculateDistance(
            userLat,
            userLng,
            job.hospital.location.lat,
            job.hospital.location.lng
          );

          // Add distance to the job object for sorting/display
          (job as any).distance = distance;
          return distance <= searchRadius;
        });

        // Sort by distance
        query.sort((a, b) => (a as any).distance - (b as any).distance);
      }

      console.log(`GET /api/jobs: ${query.length} jobs after location filtering`);

      // Fetch all applications in a single query
      const applications = await db.query.jobApplications.findMany({
        with: {
          user: {
            columns: {
              id: true,
              username: true,
              role: true
            }
          }
        }
      });

      console.log(`GET /api/jobs: Found ${applications.length} applications`);

      // Combine jobs with their applications
      const jobsWithApplications = query.map(job => ({
        ...job,
        applications: applications.filter(app => app.jobId === job.id)
      }));

      console.log('GET /api/jobs: Successfully processed jobs with applications');
      return res.json(jobsWithApplications);

    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create new job listing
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

  // Update job application endpoint
  app.post("/api/jobs/:jobId/apply", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const jobId = parseInt(req.params.jobId);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }

      // Check if job exists
      const job = await db.query.jobListings.findFirst({
        where: eq(jobListings.id, jobId),
      });

      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }

      // Check if user has already applied
      const existingApplication = await db.query.jobApplications.findFirst({
        where: and(
          eq(jobApplications.jobId, jobId),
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
          jobId: jobId,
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
          jobId: jobApplications.jobId,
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
          eq(jobApplications.jobId, jobListings.id)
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

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}