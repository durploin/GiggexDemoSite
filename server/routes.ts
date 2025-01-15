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
  cities
} from "@db/schema";
import { eq, and, ne, desc, inArray, or, isNull, sql } from "drizzle-orm";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Express user type declaration
declare global {
  namespace Express {
    interface User {
      id: number;
      role: string;
      hospitalId?: number;
    }
  }
}

// Add hospital filtering logic
export function registerRoutes(app: Express): Server {
  // Setup authentication first
  setupAuth(app);

  // Get all cities with their coordinates
  app.get("/api/cities", async (req, res) => {
    try {
      const cityList = await db
        .select({
          id: cities.id,
          name: cities.name,
          location: cities.location
        })
        .from(cities)
        .orderBy(cities.name);

      res.json(cityList);
    } catch (error) {
      console.error('Error fetching cities:', error);
      res.status(500).json({
        error: "Failed to fetch cities",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get hospitals with region filtering
  app.get("/api/hospitals", async (req, res) => {
    try {
      const { region } = req.query;
      console.log(`Fetching hospitals for region:`, region);

      let query = db.select().from(hospitals);

      if (region && typeof region === 'string') {
        // Get city coordinates from database
        const [cityData] = await db
          .select({
            location: cities.location
          })
          .from(cities)
          .where(eq(cities.name, region))
          .limit(1);

        if (cityData) {
          console.log(`Found coordinates for ${region}:`, cityData.location);

          query = query.where(sql`
            ST_DWithin(
              ST_SetSRID(ST_MakePoint(
                (${hospitals.location}->>'lng')::float,
                (${hospitals.location}->>'lat')::float
              ), 4326)::geography,
              ST_SetSRID(ST_MakePoint(${cityData.location.lng}, ${cityData.location.lat}), 4326)::geography,
              80467.2
            )
          `);
        } else {
          console.log(`No coordinates found for region: ${region}`);
          return res.json([]);
        }
      }

      const hospitalsList = await query;
      console.log(`Found ${hospitalsList.length} hospitals${region ? ` in ${region}` : ''}`);

      return res.json(hospitalsList);
    } catch (error) {
      console.error('Error fetching hospitals:', error);
      res.status(500).json({
        error: "Failed to fetch hospitals",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  app.get("/api/jobs", async (req, res) => {
    try {
      const { hospitalId, region } = req.query;
      const targetHospitalId = hospitalId ? parseInt(hospitalId as string) : null;

      console.log(`Fetching jobs with filters:`, { hospitalId: targetHospitalId, region });

      let query = db
        .select({
          id: jobListings.id,
          title: jobListings.title,
          description: jobListings.description,
          salary: jobListings.salary,
          duration: jobListings.duration,
          requirements: jobListings.requirements,
          status: jobListings.status,
          shiftType: jobListings.shift_type,
          specialty: jobListings.specialty,
          postedAt: jobListings.posted_at,
          updatedAt: jobListings.updated_at,
          hospitalId: jobListings.hospital_id,
          hospital: hospitals
        })
        .from(jobListings)
        .leftJoin(hospitals, eq(jobListings.hospital_id, hospitals.id))
        .where(eq(jobListings.status, 'open')); // Only show open jobs

      if (targetHospitalId) {
        query = query.where(eq(jobListings.hospital_id, targetHospitalId));
      } else if (region && typeof region === 'string') {
        const [cityData] = await db
          .select({ location: cities.location })
          .from(cities)
          .where(eq(cities.name, region))
          .limit(1);

        if (cityData) {
          console.log(`Filtering jobs by region: ${region} with coordinates:`, cityData.location);

          const hospitalsInRegion = await db
            .select({ id: hospitals.id })
            .from(hospitals)
            .where(sql`
              ST_DWithin(
                ST_SetSRID(ST_MakePoint(
                  (${hospitals.location}->>'lng')::float,
                  (${hospitals.location}->>'lat')::float
                ), 4326)::geography,
                ST_SetSRID(ST_MakePoint(${cityData.location.lng}, ${cityData.location.lat}), 4326)::geography,
                80467.2
              )
            `);

          const hospitalIds = hospitalsInRegion.map(h => h.id);

          if (hospitalIds.length > 0) {
            query = query.where(inArray(jobListings.hospital_id, hospitalIds));
          } else {
            return res.json([]);
          }
        } else {
          console.log(`No coordinates found for region: ${region}`);
          return res.json([]);
        }
      }

      const jobs = await query.orderBy(desc(jobListings.posted_at));
      console.log(`Found ${jobs.length} jobs matching filters`);

      const formattedJobs = jobs.map(job => ({
        ...job,
        shiftType: job.shiftType || 'day', 
        hospital: job.hospital ? {
          id: job.hospital.id,
          name: job.hospital.name,
          location: job.hospital.location,
          specialties: job.hospital.specialties || [],
          departments: job.hospital.departments || []
        } : null
      }));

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