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
import { eq, and, ne, desc, inArray, or, isNull } from "drizzle-orm";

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

  // Update the GET /api/jobs route to properly handle specialty filtering
  app.get("/api/jobs", async (req, res) => {
    try {
      console.log('GET /api/jobs: Starting to fetch jobs');
      const { lat, lng, radius = 50, hospitalId, specialty } = req.query;
      const userLat = lat ? parseFloat(lat as string) : null;
      const userLng = lng ? parseFloat(lng as string) : null;
      const searchRadius = parseInt(radius as string);

      console.log('Query params:', { lat, lng, radius, hospitalId, specialty });

      // Basic query first
      let query = db
        .select()
        .from(jobListings)
        .where(ne(jobListings.status, 'closed'));

      // Add hospital filter if specified
      if (hospitalId && hospitalId !== "all") {
        query = query.where(eq(jobListings.hospitalId, parseInt(hospitalId as string)));
      }

      // Add specialty filter if specified
      if (specialty && specialty !== "all") {
        const specialtyId = parseInt(specialty as string);
        if (!isNaN(specialtyId)) {
          console.log(`Filtering for specialty ID: ${specialtyId}`);
          query = query.where(eq(jobListings.specialty_id, specialtyId));
        }
      }

      // Execute query
      const jobs = await query;
      console.log(`Found ${jobs.length} jobs before location filtering`);

      // Filter by location if coordinates provided
      let filteredJobs = jobs;
      if (userLat && userLng) {
        // Get hospital information for location filtering
        const hospitals = await db
          .select()
          .from(jobListings)
          .leftJoin(hospitals, eq(jobListings.hospitalId, hospitals.id))
          .where(inArray(jobListings.id, jobs.map(j => j.id)));

        const hospitalMap = new Map(hospitals.map(h => [h.job.id, h.hospital]));

        filteredJobs = jobs.filter(job => {
          const hospital = hospitalMap.get(job.id);
          if (!hospital?.location) return false;

          const distance = calculateDistance(
            userLat,
            userLng,
            hospital.location.lat,
            hospital.location.lng
          );

          // Add distance to the job object for sorting/display
          (job as any).distance = distance;
          return distance <= searchRadius;
        });

        // Sort by distance
        filteredJobs.sort((a, b) => (a as any).distance - (b as any).distance);
      }

      console.log(`Returning ${filteredJobs.length} jobs after filtering`);

      // Get specialty information for filtered jobs
      const specialtiesInfo = await db
        .select()
        .from(jobListings)
        .leftJoin(specialties, eq(jobListings.specialty_id, specialties.id))
        .where(inArray(jobListings.id, filteredJobs.map(j => j.id)));

      const specialtyMap = new Map(specialtiesInfo.map(s => [s.job.id, s.specialty]));

      // Transform jobs with specialty information
      const transformedJobs = await Promise.all(
        filteredJobs.map(async (job) => {
          const specialty = specialtyMap.get(job.id);
          const [hospital] = await db
            .select()
            .from(hospitals)
            .where(eq(hospitals.id, job.hospitalId));

          return {
            id: job.id,
            title: job.title,
            description: job.description,
            salary: job.salary,
            duration: job.duration,
            specialty: specialty?.name ?? 'Unknown',
            specialty_id: job.specialty_id,
            requirements: job.requirements,
            status: job.status,
            shiftType: job.shiftType,
            postedAt: job.postedAt,
            updatedAt: job.updatedAt,
            hospital: hospital ? {
              id: hospital.id,
              name: hospital.name,
              location: hospital.location,
              specialties: hospital.specialties || []
            } : null,
            distance: (job as any).distance
          };
        })
      );

      // Log sample job for debugging
      if (transformedJobs.length > 0) {
        console.log('Sample transformed job:', {
          id: transformedJobs[0].id,
          specialty: transformedJobs[0].specialty,
          specialty_id: transformedJobs[0].specialty_id
        });
      }

      return res.json(transformedJobs);

    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Fix the SQL error in the applications query
  app.get("/api/applications/current", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'hospital_recruiter';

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
          jobDescription: jobListings.description,
          specialty: specialties.name,
        })
        .from(jobApplications)
        .innerJoin(
          jobListings,
          eq(jobApplications.jobId, jobListings.id)
        )
        .leftJoin(
          specialties,
          eq(jobListings.specialty_id, specialties.id)
        )
        .where(
          isAdmin
            ? eq(jobListings.hospitalId, req.user.hospitalId)
            : eq(jobApplications.userId, req.user.id)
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
              specialty: app.specialty,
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

  // Create new job listing
  app.post("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      const { title, description, salary, duration, specialty, specialtyId, requirements } = req.body;

      // Create the job listing
      const [newJob] = await db.insert(jobListings)
        .values({
          title,
          description,
          salary,
          duration,
          specialty,
          specialtyId,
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


  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}