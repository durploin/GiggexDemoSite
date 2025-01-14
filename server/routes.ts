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
  userApplications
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

// Fix job listings type issues
interface JobWithHospital extends SelectJobListing {
  hospital: {
    id: number;
    name: string;
    location: { lat: number; lng: number };
    specialties: string[];
    departments: string[];
  } | null;
}

async function formatJobForResponse(job: any): Promise<JobWithHospital> {
  return {
    ...job,
    shift_type: job.shift_type || 'day', // Ensure shift_type is never undefined
    hospital: job.hospital ? {
      id: job.hospital.id,
      name: job.hospital.name,
      location: job.hospital.location,
      specialties: job.hospital.specialties,
      departments: job.hospital.departments
    } : null
  };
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
              specialtyIds.map((specialtyId: number) => ({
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

  // Add new route for getting hospitals by region
  app.get("/api/hospitals", async (req, res) => {
    try {
      const { region } = req.query;

      // Base query for hospitals
      let query = db.select().from(hospitals);

      // Add region filtering if specified
      if (region) {
        const regionCoordinates: Record<string, { lat: number, lng: number }> = {
          'San Francisco': { lat: 37.7749, lng: -122.4194 },
          'Los Angeles': { lat: 34.0522, lng: -118.2437 },
          'New York': { lat: 40.7128, lng: -74.0060 },
          'Boston': { lat: 42.3601, lng: -71.0589 },
          'Philadelphia': { lat: 39.9526, lng: -75.1652 },
          'Chicago': { lat: 41.8781, lng: -87.6298 },
        };

        const coords = regionCoordinates[region as string];
        if (coords) {
          console.log(`Filtering hospitals for region: ${region} at coordinates:`, coords);
          query = query.where(sql`
            ST_DWithin(
              ST_SetSRID(ST_MakePoint(
                (location->>'lng')::float,
                (location->>'lat')::float
              ), 4326)::geography,
              ST_SetSRID(ST_MakePoint(${coords.lng}, ${coords.lat}), 4326)::geography,
              80467.2  -- 50 miles in meters
            )
          `);
        }
      }

      const hospitalsList = await query;
      console.log(`Found ${hospitalsList.length} hospitals for region: ${region}`);
      return res.json(hospitalsList);
    } catch (error) {
      console.error('Error fetching hospitals:', error);
      res.status(500).json({
        error: "Failed to fetch hospitals",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Jobs endpoint with region filtering
  app.get("/api/jobs", async (req, res) => {
    try {
      const { hospitalId, region } = req.query;
      const targetHospitalId = hospitalId ? parseInt(hospitalId as string) : null;

      console.log(`Fetching jobs with hospitalId: ${targetHospitalId}, region: ${region}`);

      let query = db
        .select({
          id: jobListings.id,
          title: jobListings.title,
          description: jobListings.description,
          salary: jobListings.salary,
          duration: jobListings.duration,
          requirements: jobListings.requirements,
          status: jobListings.status,
          shift_type: jobListings.shift_type,
          specialty: jobListings.specialty,
          posted_at: jobListings.posted_at,
          updated_at: jobListings.updated_at,
          hospital_id: jobListings.hospital_id,
          hospital: hospitals
        })
        .from(jobListings)
        .leftJoin(hospitals, eq(jobListings.hospital_id, hospitals.id));

      if (targetHospitalId) {
        console.log(`Filtering by hospital ID: ${targetHospitalId}`);
        query = query.where(eq(jobListings.hospital_id, targetHospitalId));
      } else if (region) {
        const regionCoordinates: Record<string, { lat: number, lng: number }> = {
          'San Francisco': { lat: 37.7749, lng: -122.4194 },
          'Los Angeles': { lat: 34.0522, lng: -118.2437 },
          'New York': { lat: 40.7128, lng: -74.0060 },
          'Boston': { lat: 42.3601, lng: -71.0589 },
          'Philadelphia': { lat: 39.9526, lng: -75.1652 },
          'Chicago': { lat: 41.8781, lng: -87.6298 },
        };

        const coords = regionCoordinates[region as string];
        if (coords) {
          console.log(`Filtering jobs for region: ${region} at coordinates:`, coords);
          query = query.where(sql`
            ST_DWithin(
              ST_SetSRID(ST_MakePoint(
                (hospitals.location->>'lng')::float,
                (hospitals.location->>'lat')::float
              ), 4326)::geography,
              ST_SetSRID(ST_MakePoint(${coords.lng}, ${coords.lat}), 4326)::geography,
              80467.2  -- 50 miles in meters
            )
          `);
        }
      }

      query = query.orderBy(desc(jobListings.posted_at));

      const jobs = await query;
      console.log(`Found ${jobs.length} jobs for ${region ? `region: ${region}` : `hospital: ${targetHospitalId}`}`);

      const formattedJobs = await Promise.all(jobs.map(formatJobForResponse));
      return res.json(formattedJobs);

    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create new job
  app.post("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      const { title, description, salary, duration, requirements, specialty_id } = req.body;

      // Create the job listing with proper type checking
      const [newJob] = await db.insert(jobListings)
        .values({
          title,
          description,
          salary,
          duration,
          requirements,
          specialty_id,
          hospitalId: req.user.hospitalId!,
          status: 'open',
          shiftType: 'day',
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

  // Get current applications
  app.get("/api/applications/current", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const isAdmin = req.user.role === 'admin' || req.user.role === 'hospital_recruiter';

      const applications = await db
        .select({
          application: {
            id: jobApplications.id,
            appliedAt: jobApplications.appliedAt,
            updatedAt: jobApplications.updatedAt,
          },
          userApplication: {
            id: userApplications.id,
            status: userApplications.status,
            coverLetter: userApplications.coverLetter,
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
            specialty_id: jobListings.specialty_id,
          },
          hospital: {
            id: hospitals.id,
            name: hospitals.name,
            location: hospitals.location,
            specialties: hospitals.specialties,
            departments: hospitals.departments,
          },
          specialty: {
            id: specialties.id,
            name: specialties.name,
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
      const existingApplication = await db.select()
        .from(jobApplications)
        .innerJoin(userApplications, eq(jobApplications.userApplicationId, userApplications.id))
        .where(and(
          eq(jobApplications.jobId, jobId),
          eq(userApplications.userId, req.user.id)
        ))
        .limit(1);

      if (existingApplication && existingApplication.length > 0) {
        return res.status(400).json({ error: "You have already applied for this job" });
      }

      // Create user application first
      const { coverLetter } = req.body;
      const [userApplication] = await db
        .insert(userApplications)
        .values({
          userId: req.user.id,
          status: 'pending',
          coverLetter: coverLetter || null,
        })
        .returning();

      // Create job application linked to user application
      const [application] = await db
        .insert(jobApplications)
        .values({
          jobId,
          userApplicationId: userApplication.id,
        })
        .returning();

      console.log(`Successfully created application for job ${jobId}`);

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