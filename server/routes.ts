import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import express from 'express';
import { setupAuth } from "./auth";
import {
  jobs,
  users,
  hospitals,
  jobApplications,
  shiftTypeEnum,
  credentials,
  credentialDocuments,
  credentialStatusEnum,
  verificationStatusEnum,
  documentTypeEnum,
  credentialCategories
} from "@db/schema";
import { eq, sql, ne, and, desc } from "drizzle-orm";
import multer from "multer";
import { uploadDocument, generateSasUrl, verifyBlobExists, ensureContainer } from "./services/azure-storage";
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import path from "path";
import fs from "fs";

type SpecialtyType = 'Critical Care' | 'Emergency' | 'Surgery' | 'Pediatrics' | 'Oncology' | 
                     'Cardiology' | 'Neurology' | 'Research' | 'Orthopedics' | 'Transplant';

type SpecialtyMap = {
  [K in SpecialtyType]: string[];
};

const relatedSpecialties: SpecialtyMap = {
  'Critical Care': ['Emergency', 'Surgery', 'ICU', 'Trauma'],
  'Emergency': ['Critical Care', 'Trauma', 'ICU'],
  'Surgery': ['Critical Care', 'Orthopedics', 'Transplant', 'ICU'],
  'Pediatrics': ['Emergency', 'ICU', 'Critical Care'],
  'Oncology': ['Research', 'Surgery'],
  'Cardiology': ['Critical Care', 'Surgery', 'Research'],
  'Neurology': ['Critical Care', 'Surgery', 'Research'],
  'Research': ['Oncology', 'Cardiology', 'Neurology'],
  'Orthopedics': ['Surgery', 'Emergency'],
  'Transplant': ['Surgery', 'Critical Care']
} as const;

export function registerRoutes(app: Express): Server {
  setupAuth(app);

  // Configure multer for memory storage
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB limit
    },
  });

  // Basic health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Test route to add jobs
  app.post("/api/test/add-jobs", async (req, res) => {
    try {
      // Create sample hospitals if they don't exist
      const sampleHospitals = [
        {
          name: 'NY Presbyterian',
          location: { lat: 40.7644, lng: -73.9857 },
          specialties: ['Cardiology', 'Neurology', 'Oncology', 'Pediatrics', 'Critical Care', 'Emergency', 'Surgery'],
          departments: ['Cardiology', 'Neurology', 'Oncology', 'ICU', 'Emergency', 'Surgery']
        },
        {
          name: 'Mount Sinai Hospital',
          location: { lat: 40.7900, lng: -73.9527 },
          specialties: ['Surgery', 'Oncology', 'Transplant', 'Research', 'Critical Care', 'Emergency'],
          departments: ['Surgery', 'Oncology', 'Research', 'ICU', 'Emergency']
        },
        {
          name: 'SF General Hospital',
          location: { lat: 37.7558, lng: -122.4449 },
          specialties: ['Emergency', 'Trauma', 'Surgery', 'Critical Care', 'Pediatrics'],
          departments: ['Emergency', 'Surgery', 'ICU', 'Trauma', 'Pediatrics']
        },
        {
          name: 'Stanford Medical Center',
          location: { lat: 37.4337, lng: -122.1751 },
          specialties: ['Research', 'Cardiology', 'Neurology', 'Oncology', 'Critical Care', 'Surgery'],
          departments: ['Research', 'Cardiology', 'Neurology', 'ICU', 'Surgery']
        },
        {
          name: 'UCLA Medical Center',
          location: { lat: 34.0661, lng: -118.4452 },
          specialties: ['Transplant', 'Pediatrics', 'Oncology', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Surgery', 'Pediatrics', 'Oncology', 'ICU', 'Emergency']
        },
        {
          name: 'Massachusetts General',
          location: { lat: 42.3626, lng: -71.0686 },
          specialties: ['Research', 'Cardiology', 'Neurology', 'Critical Care', 'Emergency', 'Surgery'],
          departments: ['Research', 'Cardiology', 'Neurology', 'ICU', 'Emergency']
        },
        {
          name: 'Cleveland Clinic',
          location: { lat: 41.5024, lng: -81.6210 },
          specialties: ['Cardiology', 'Orthopedics', 'Research', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Cardiology', 'Surgery', 'Research', 'ICU', 'Emergency']
        },
        {
          name: 'Johns Hopkins Hospital',
          location: { lat: 39.2964, lng: -76.5926 },
          specialties: ['Research', 'Oncology', 'Pediatrics', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Research', 'Oncology', 'Pediatrics', 'ICU', 'Emergency']
        },
        {
          name: 'Mayo Clinic',
          location: { lat: 44.0225, lng: -92.4669 },
          specialties: ['Research', 'Neurology', 'Cardiology', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Research', 'Neurology', 'Cardiology', 'ICU', 'Emergency']
        },
        {
          name: 'Northwestern Memorial',
          location: { lat: 41.8946, lng: -87.6205 },
          specialties: ['Cardiology', 'Oncology', 'Transplant', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Cardiology', 'Oncology', 'Surgery', 'ICU', 'Emergency']
        },
        {
          name: 'Brigham and Women\'s',
          location: { lat: 42.3359, lng: -71.1070 },
          specialties: ['Research', 'Oncology', 'Cardiology', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Research', 'Oncology', 'Cardiology', 'ICU', 'Emergency']
        },
        {
          name: 'UCSF Medical Center',
          location: { lat: 37.7629, lng: -122.4578 },
          specialties: ['Research', 'Neurology', 'Oncology', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Research', 'Neurology', 'Oncology', 'ICU', 'Emergency']
        },
        {
          name: 'NewYork-Presbyterian Queens',
          location: { lat: 40.7425, lng: -73.8261 },
          specialties: ['Emergency', 'Surgery', 'Pediatrics', 'Critical Care', 'Oncology', 'Cardiology'],
          departments: ['Emergency', 'Surgery', 'Pediatrics', 'ICU', 'Oncology']
        },
        {
          name: 'Lenox Hill Hospital',
          location: { lat: 40.7738, lng: -73.9600 },
          specialties: ['Cardiology', 'Orthopedics', 'Neurology', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Cardiology', 'Surgery', 'Neurology', 'ICU', 'Emergency']
        },
        {
          name: 'Jackson Memorial Hospital',
          location: { lat: 25.7906, lng: -80.2155 },
          specialties: ['Emergency', 'Trauma', 'Surgery', 'Critical Care', 'Pediatrics', 'Transplant'],
          departments: ['Emergency', 'Surgery', 'ICU', 'Trauma', 'Pediatrics']
        },
        {
          name: 'Penn Medicine',
          location: { lat: 39.9496, lng: -75.1927 },
          specialties: ['Research', 'Oncology', 'Cardiology', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Research', 'Oncology', 'Cardiology', 'ICU', 'Emergency']
        },
        {
          name: 'Vanderbilt University Medical Center',
          location: { lat: 36.1447, lng: -86.8027 },
          specialties: ['Research', 'Pediatrics', 'Oncology', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Research', 'Pediatrics', 'Oncology', 'ICU', 'Emergency']
        },
        {
          name: 'Houston Methodist Hospital',
          location: { lat: 29.7097, lng: -95.4010 },
          specialties: ['Cardiology', 'Oncology', 'Neurology', 'Critical Care', 'Surgery', 'Emergency'],
          departments: ['Cardiology', 'Oncology', 'Neurology', 'ICU', 'Emergency']
        },
        {
          name: 'UCHealth University of Colorado',
          location: { lat: 39.7446, lng: -104.8377 },
          specialties: ['Research', 'Emergency', 'Surgery', 'Critical Care', 'Oncology', 'Cardiology'],
          departments: ['Research', 'Emergency', 'Surgery', 'ICU', 'Oncology']
        },
        {
          name: 'UW Medical Center',
          location: { lat: 47.6498, lng: -122.3079 },
          specialties: ['Research', 'Transplant', 'Surgery', 'Critical Care', 'Emergency', 'Neurology'],
          departments: ['Research', 'Surgery', 'ICU', 'Emergency', 'Neurology']
        },
      ];

      console.log('Creating sample hospitals...');
      for (const hospital of sampleHospitals) {
        await db.insert(hospitals).values(hospital).onConflictDoNothing();
      }

      // Get all hospitals and create jobs
      const allHospitals = await db.query.hospitals.findMany();
      console.log(`Creating jobs for ${allHospitals.length} hospitals`);

      for (const hospital of allHospitals) {
        console.log(`Creating jobs for hospital: ${hospital.name}`);

        // Create jobs for each specialty and shift type combination
        for (const specialty of Object.keys(relatedSpecialties) as SpecialtyType[]) {
          for (const shiftType of shiftTypeEnum.enumValues) {
            // Create job with proper salary calculation
            const baseRange = baseSalaryRanges[specialty];
            const multiplier = shiftMultipliers[shiftType];
            const weeklyRate = Math.round(
              (baseRange.min + Math.floor(Math.random() * (baseRange.max - baseRange.min))) * multiplier
            );

            await db.insert(jobs).values({
              title: `${specialty} Nurse`,
              hospitalId: hospital.id,
              description: `Join our team as a ${specialty} Nurse at ${hospital.name}. We offer competitive pay, flexible schedules, and a supportive work environment.`,
              salary: weeklyRate.toString(),
              duration: ['13 weeks', '26 weeks', '39 weeks'][Math.floor(Math.random() * 3)],
              specialty,
              requirements: `Minimum 2 years ${specialty} experience required. Must have active state license.`,
              status: 'open',
              shiftType,
              postedBy: 1,
              postedAt: new Date(),
              updatedAt: new Date()
            });
          }
        }
      }

      // Create credential categories
      const categories = [
        {
          name: 'Nursing License',
          description: 'State nursing license',
          required: true,
          displayOrder: 1
        },
        {
          name: 'Certifications',
          description: 'Professional nursing certifications',
          required: true,
          displayOrder: 2
        },
        {
          name: 'Education',
          description: 'Educational background and degrees',
          required: true,
          displayOrder: 3
        },
        {
          name: 'References',
          description: 'Professional references',
          required: true,
          displayOrder: 4
        }
      ];

      console.log('Creating credential categories...');
      for (const category of categories) {
        await db.insert(credentialCategories).values(category).onConflictDoNothing();
      }

      // Create sample nurses if they don't exist
      const nurseData = [
        {
          username: "nurse1",
          password: await bcrypt.hash("1234", 10),
          email: "nurse1@example.com",
          fullName: "Sarah Johnson",
          role: "nurse",
          specialties: ["Critical Care", "Emergency"],
          yearsOfExperience: 5,
          certifications: ["RN", "CCRN"],
          defaultLocationName: "New York",
          defaultLocation: { lat: 40.7128, lng: -74.0060 },
          defaultRadius: 50
        },
        {
          username: "nurse2",
          password: await bcrypt.hash("1234", 10),
          email: "nurse2@example.com",
          fullName: "Michael Chen",
          role: "nurse",
          specialties: ["ICU", "Emergency"],
          yearsOfExperience: 3,
          certifications: ["RN", "CEN"],
          defaultLocationName: "San Francisco",
          defaultLocation: { lat: 37.7749, lng: -122.4194 },
          defaultRadius: 50
        }
      ];

      console.log('Creating sample nurses...');
      // Create or update nurses
      for (const nurse of nurseData) {
        await db.insert(users)
          .values(nurse)
          .onConflictDoNothing();
      }

      // Create applications
      const allNurses = await db.query.users.findMany({
        where: eq(users.role, 'nurse')
      });

      const openJobs = await db.query.jobs.findMany({
        where: eq(jobs.status, 'open')
      });

      console.log('Creating job applications...');
      for (const nurse of allNurses) {
        let applicationCount = 0;
        const maxApplications = 10; // Limit applications per nurse

        // Randomly select and shuffle jobs
        const shuffledJobs = [...openJobs].sort(() => Math.random() - 0.5);

        for (const job of shuffledJobs) {
          if (applicationCount >= maxApplications) break;

          await db.insert(jobApplications)
            .values({
              userId: nurse.id,
              jobId: job.id,
              status: 'applied',
              notes: `Application from ${nurse.fullName} with ${nurse.yearsOfExperience} years of experience`,
              appliedAt: new Date(),
              updatedAt: new Date(),
            })
            .onConflictDoNothing();

          applicationCount++;
        }
      }

      res.json({ message: "Test data created successfully" });
    } catch (error) {
      console.error('Error creating test data:', error);
      res.status(500).json({
        error: "Failed to create test data",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get jobs (different view based on user role)
  app.get("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);
      const radius = parseFloat(req.query.radius as string) || 50;

      if (isNaN(lat) || isNaN(lng)) {
        return res.status(400).json({
          error: "Invalid parameters",
          details: { lat, lng, radius },
        });
      }

      const allJobs = await db.query.jobs.findMany({
        with: {
          hospital: true,
          applications: {
            where: ne(jobApplications.status, 'withdrawn')
          }
        }
      });

      // Calculate distance and filter jobs
      const filteredJobs = allJobs.filter(job => {
        if (!job.hospital?.location) return false;

        const distance = calculateDistance(
          lat,
          lng,
          job.hospital.location.lat,
          job.hospital.location.lng
        );

        return distance <= radius;
      });

      res.json(filteredJobs);
    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Helper function for distance calculation
  function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 3959; // Radius of the earth in miles
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in miles
  }
  // Add change password endpoint
  app.post("/api/change-password", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { currentPassword, newPassword } = req.body;

      // Verify current password
      const user = await db.query.users.findFirst({
        where: eq(users.id, req.user!.id)
      });

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return res.status(400).json({ error: "Current password is incorrect" });
      }

      // Hash new password and update
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await db.update(users)
        .set({
          password: hashedPassword,
          lastPasswordChange: new Date(),
          updatedAt: new Date()
        })
        .where(eq(users.id, req.user!.id));

      res.json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      res.status(500).json({
        error: "Failed to change password",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add login endpoint with remember me functionality
  app.post("/api/login", async (req, res) => {
    try {
      const { username, password, rememberMe } = req.body;

      const user = await db.query.users.findFirst({
        where: eq(users.username, username)
      });

      if (!user) {
        return res.status(400).json({ error: "Invalid username or password" });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(400).json({ error: "Invalid username or password" });
      }

      // Generate remember me token if requested
      if (rememberMe) {
        const token = crypto.randomBytes(32).toString('hex');
        await db.update(users)
          .set({
            rememberToken: token,
            updatedAt: new Date()
          })
          .where(eq(users.id, user.id));

        // Set remember me cookie - 30 days expiry
        res.cookie('remember_token', token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
        });
      }

      // Set session
      req.login(user, (err) => {
        if (err) {
          return res.status(500).json({ error: "Login failed", details: err.message });
        }
        res.json({
          message: "Login successful",
          user: {
            id: user.id,
            username: user.username,
            role: user.role
          }
        });
      });
    } catch (error) {
      console.error("Error in login:", error);
      res.status(500).json({
        error: "Login failed",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });


  // Get hospital information
  app.get("/api/hospitals/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      const hospital = await db.query.hospitals.findFirst({
        where: eq(hospitals.id, hospitalId)
      });

      if (!hospital) {
        return res.status(404).json({ error: "Hospital not found" });
      }

      res.json(hospital);
    } catch (error) {
      console.error('Error fetching hospital:', error);
      res.status(500).json({
        error: "Failed to fetch hospital information",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add profile update endpoint
  app.put("/api/user/profile", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userId = req.user?.id;
      if (!userId) {
        return res.status(400).json({ error: "User ID not found" });
      }

      const {
        email,
        fullName,
        currentPassword,
        newPassword,
        specialties,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultRadius,
        preferredShiftType,
      } = req.body;

      // Find the selected city coordinates
      const defaultLocation = AVAILABLE_CITIES.find(
        city => city.name === defaultLocationName
      )?.coordinates;

      // Update user profile
      const [updatedUser] = await db
        .update(users)
        .set({
          email,
          fullName,
          specialties,
          yearsOfExperience,
          certifications,
          defaultLocationName,
          defaultLocation,
          defaultRadius,
          preferredShiftType,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();

      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({
        error: "Failed to update profile",
        details: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Get job applicant counts (separate endpoint)
  app.get("/api/jobs/counts", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user?.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to view applicant counts" });
      }

      const counts = await db.execute(sql`
        SELECT 
          j.id AS job_id,
          j.title AS job_title,
          COUNT(CASE WHEN ja.status != 'withdrawn' THEN ja.id END) AS applicant_count
        FROM 
          jobs j
          LEFT JOIN job_applications ja ON ja.job_id = j.id
        WHERE 
          j.hospital_id = ${req.user.hospitalId}
        GROUP BY 
          j.id, j.title
        ORDER BY 
          applicant_count DESC
      `);

      res.json(counts.rows);
    } catch (error) {
      console.error('Error fetching job counts:', error);
      res.status(500).json({
        error: "Failed to fetch job counts",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get applicants for a specific job (hospital recruiter view)
  app.get("/api/jobs/:jobId/applicants", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to view applicants" });
      }

      const jobId = parseInt(req.params.jobId);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }

      // Get the applicants with job details in a single query
      const applicants = await db.query.jobApplications.findMany({
        where: eq(jobApplications.jobId, jobId),
        with: {
          job: {
            columns: {
              id: true,
              title: true,
              salary: true,
              duration: true,
              shiftType: true,
              postedAt: true
            }
          },
          user: {
            columns: {
              id: true,
              fullName: true,
              email: true,
              yearsOfExperience: true
            }
          }
        }
      });

      res.json(applicants);
    } catch (error) {
      console.error('Error in GET /api/jobs/:jobId/applicants:', error);
      res.status(500).json({
        error: "Failed to fetch applicants",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create a new job
  app.post("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      console.log("POST /api/jobs - User attempting to create job:", {
        id: req.user?.id,
        role: req.user?.role,
        hospitalId: req.user?.hospitalId
      });

      // Check if the user has permission to manage jobs
      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        console.log("Authorization failed - User role:", req.user?.role);
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      if (!req.user.hospitalId) {
        console.log("No hospital ID found for user:", req.user?.id);
        return res.status(400).json({ error: "No hospital associated with user" });
      }

      const { title, description, salary, duration, specialty, requirements } = req.body;

      const [newJob] = await db.insert(jobs).values({
        title,
        description,
        salary,
        duration,
        specialty,
        requirements,
        hospitalId: req.user.hospitalId,
        postedBy: req.user.id,
        status: 'open',
        postedAt: new Date(),
        updatedAt: new Date(),
      }).returning();

      console.log("Job created successfully:", newJob);
      res.status(201).json(newJob);
    } catch (error) {
      console.error('Error in POST /api/jobs:', error);
      res.status(500).json({
        error: "Failed to create job",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update a job
  app.put("/api/jobs/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      if (req.user?.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }
      const jobId = parseInt(req.params.id);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }
      const { title, description, salary, duration, specialty, requirements, status } = req.body;
      await db.update(jobs).set({ title, description, salary, duration, specialty, requirements, status, updatedAt: new Date() }).where(eq(jobs.id, jobId));
      const updatedJob = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
      res.json(updatedJob);
    } catch (error) {
      console.error("Error updating job:", error);
      res.status(500).json({ error: "Failed to update job", details: error instanceof Error ? error.message : String(error) });
    }
  });

  // Delete a job
  app.delete("/api/jobs/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Check if the user has permission to manage jobs
      if (req.user?.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      const jobId = parseInt(req.params.id);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }

      // Verify the job belongs to the user's hospital
      const [job] = await db.select()
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }

      if (job.hospitalId !== req.user.hospitalId) {
        return res.status(403).json({ error: "Not authorized to delete this job" });
      }

      await db.delete(jobs).where(eq(jobs.id, jobId));

      res.json({ message: "Job deleted successfully" });
    } catch (error) {
      console.error('Error in DELETE /api/jobs:', error);
      res.status(500).json({
        error: "Failed to delete job",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get all jobs with their hospital information
  app.get("/api/jobs/all", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const allJobs = await db.query.jobs.findMany({
        with: {
          hospital: true
        }
      });

      res.json(allJobs);
    } catch (error) {
      console.error('Error in /api/jobs/all:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get available jobs with hospital information
  app.get("/api/jobs-geo", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);
      const radius = parseFloat(req.query.radius as string);
      const userSpecialties = (req.user?.specialties ||[]) as string[];

      if (isNaN(lat) || isNaN(lng) || isNaN(radius)) {
        return res.status(400).json({
          error: "Invalid parameters",
          details: { lat, lng, radius },
        });
      }

      // Get all jobs with their hospital information
      const allJobs = await db.query.jobs.findMany({
        with: {
          hospital: true
        }
      });

      // Filter jobs based on hospital location and specialties
      const filteredJobs = allJobs.filter((job) => {
        if (!job.hospital) return false;

        const distance = calculateDistance(
          lat,
          lng,
          job.hospital.location.lat,
          job.hospital.location.lng
        );

        const matchesSpecialty = userSpecialties.length === 0 ||
          userSpecialties.some(specialty => job.specialty.includes(specialty));

        return distance <= radius && matchesSpecialty;
      });

      res.json(filteredJobs);
    } catch (error) {
      console.error('Error in /api/jobs-geo:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create sample applicants (temporary route for testing)
  app.post("/api/seed-applicants", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized" });
      }

      // Get all jobs to create applicants for
      const allJobs = await db.query.jobs.findMany({
        where: eq(jobs.status, 'open')
      });

      const jobIds = allJobs.map(job => job.id);
      console.log(`Found ${jobIds.length} open jobs to seed applicants for`);

      // Create sample nurse users if they don't exist
      const nurseData = [
        {
          username: "nurse1",
          password: await bcrypt.hash("password123", 10),
          email: "nurse1@example.com",
          fullName: "Sarah Johnson",
          role: "nurse",
          specialties: ["Critical Care", "Emergency"],
          yearsOfExperience: 5,
          certifications: ["RN", "CCRN"],
        },
        {
          username: "nurse2",
          password: await bcrypt.hash("password123", 10),
          email: "nurse2@example.com",
          fullName: "Michael Chen",
          role: "nurse",
          specialties: ["ICU", "Emergency"],
          yearsOfExperience: 3,
          certifications: ["RN", "CEN"],
        },
        {
          username: "nurse3",
          password: await bcrypt.hash("password123", 10),
          email: "nurse3@example.com",
          fullName: "Emily Rodriguez",
          role: "nurse",
          specialties: ["Emergency", "Pediatrics"],
          yearsOfExperience: 7,
          certifications: ["RN", "CPEN"],
        }
      ];

      console.log('Creating sample nurses...');

      // Create or update nurses
      const existingNurses = await db.query.users.findMany({
        where: eq(users.role, 'nurse')
      });

      const existingUsernames = new Set(existingNurses.map(n => n.username));
      const nursesToCreate = nurseData.filter(n => !existingUsernames.has(n.username));

      const createdNurses = await Promise.all(
        nursesToCreate.map(nurse =>
          db.insert(users)
            .values({
              ...nurse,
              updatedAt: new Date()
            })
            .returning()
            .then(([user]) => user)
        )
      );

      const allNurses = [...existingNurses, ...createdNurses];
      console.log(`Created/Updated ${allNurses.length} nurses`);

      // Create applications for each job
      const applications = [];
      for (const jobId of jobIds) {
        // Randomly select 2-3 nurses for each job
        const numApplicants = Math.floor(Math.random() * 2) + 2; // 2 to 3 applicants
        const selectedNurses = [...allNurses]
          .sort(() => 0.5 - Math.random())
          .slice(0, numApplicants);

        console.log(`Creating ${numApplicants} applications for job ${jobId}`);

        const jobApplications = await Promise.all(
          selectedNurses.map(async (nurse) => {
            const [application] = await db.insert(jobApplications)
              .values({
                userId: nurse.id,
                jobId: jobId,
                status: 'applied', //Random status
                notes: `Application from ${nurse.fullName}with ${nurse.yearsOfExperience} years of experience`,
                appliedAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000), // Random date within last 7 days
                updatedAt: new Date(),
              })
              .returning();
            return application;
          })
        );

        console.log(`Created ${jobApplications.length} applications for job ${jobId}`);
        applications.push(...jobApplications);
      }

      console.log(`Total applications created: ${applications.length}`);

      res.status(201).json({
        message: "Sample applicants created successfully",
        applications
      });
    } catch (error) {
      console.error('Error in POST /api/seed-applicants:', error);
      res.status(500).json({
        error: "Failed to create sample applicants",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get current user's applications with job details
  app.get("/api/applications/current", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      console.log('Fetching applications for user:', {
        userId: req.user.id,
        role: req.user.role
      });

      const applications = await db.query.jobApplications.findMany({
        where: and(
          eq(jobApplications.userId, req.user.id),
          ne(jobApplications.status, 'withdrawn')
        ),
        with: {
          job: {
            with: {
              hospital: true
            }
          }
        },
        orderBy: [sql`${jobApplications.updatedAt} DESC`]
      });

      console.log('Found applications:', {
        count: applications.length,
        applications: applications.map(a => ({
          id: a.id,
          jobId: a.jobId,
          status: a.status
        }))
      });

      res.json(applications);
    } catch (error) {
      console.error('Error fetching current applications:', error);
      res.status(500).json({
        error: "Failed to fetch applications",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get all applications for the current user
  app.get("/api/applications", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const applications = await db.query.jobApplications.findMany({
        where: eq(jobApplications.userId, req.user.id),
        with: {
          job: {
            with: {
              hospital: true
            }
          }
        },
        orderBy: [jobApplications.updatedAt, jobApplications.appliedAt]
      });

      res.json(applications);
    } catch (error) {
      console.error('Error fetching applications:', error);
      res.status(500).json({
        error: "Failed to fetch applications",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Adding document viewing endpoint with proper error handling
  app.get("/api/credentials/:credentialId/documents/:documentId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const credentialId = parseInt(req.params.credentialId);
      const documentId = parseInt(req.params.documentId);

      if (isNaN(credentialId) || isNaN(documentId)) {
        return res.status(400).json({ error: "Invalid credential or document ID" });
      }

      // Get document with credential info to verify ownership
      const [document] = await db
        .select()
        .from(credentialDocuments)
        .where(
          and(
            eq(credentialDocuments.id, documentId),
            eq(credentialDocuments.credentialId, credentialId)
          )
        )
        .limit(1);

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Get credential to verify ownership
      const [credential] = await db
        .select()
        .from(credentials)
        .where(eq(credentials.id, credentialId))
        .limit(1);

      if (!credential) {
        return res.status(404).json({ error: "Credential not found" });
      }

      // Verify user owns the credential or is an admin
      if (credential.userId !== req.user!.id && req.user!.role !== 'admin') {
        return res.status(403).json({ error: "Not authorized to view this document" });
      }

      // Generate SAS URL that expires in 15 minutes
      const viewUrl = await generateSasUrl(document.fileUrl, 15);

      res.json({
        documentId: document.id,
        fileName: document.fileName,
        mimeType: document.mimeType,
        viewUrl
      });
    } catch (error) {
      console.error('Error in GET /api/credentials/:credentialId/documents/:documentId:', error);
      res.status(500).json({
        error: "Failed to generate document view URL",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update application status
  app.patch("/api/applications/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const applicationId = parseInt(req.params.id);
      if (isNaN(applicationId)) {
        return res.status(400).json({ error: "Invalid application ID" });
      }

      const { status, notes } = req.body;

      // Verify the application belongs to the user
      const [application] = await db
        .select()
        .from(jobApplications)
        .where(eq(jobApplications.id, applicationId))
        .where(eq(jobApplications.userId, req.user.id))
        .limit(1);

      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }

      const [updatedApplication] = await db
        .update(jobApplications)
        .set({
          status,
          notes,
          updatedAt: new Date()
        })
        .where(eq(jobApplications.id, applicationId))
        .returning();

      res.json(updatedApplication);
    } catch (error) {
      console.error('Error updating application:', error);
      res.status(500).json({
        error: "Failed to update application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Withdraw application
  app.post("/api/applications/:id/withdraw", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const applicationId = parseInt(req.params.id);
      if (isNaN(applicationId)) {
        return res.status(400).json({ error: "Invalid application ID" });
      }

      // Verify the application belongs to the user
      const [application] = await db.select()
        .from(jobApplications)
        .where(
          and(
            eq(jobApplications.id, applicationId),
            eq(jobApplications.userId, req.user.id)
          )
        )
        .limit(1);

      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }

      const [updatedApplication] = await db
        .update(jobApplications)
        .set({
          status: 'withdrawn',
          updatedAt: new Date()
        })
        .where(eq(jobApplications.id, applicationId))
        .returning();

      res.json(updatedApplication);
    } catch (error) {
      console.error('Error withdrawing application:', error);
      res.status(500).json({
        error: "Failed to withdraw application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add job application endpoint
  app.post("/api/jobs/:jobId/apply", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user?.role !== 'nurse') {
        return res.status(403).json({ error: "Only nurses can apply for jobs" });
      }
      const jobId = parseInt(req.params.jobId);
      if (isNaN(jobId)) {
        return res.status(400).json({ error: "Invalid job ID" });
      }

      // Check if job exists
      const [job] = await db
        .select()
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }

      // Check if already applied and application is still active
      const existingApplication = await db.query.jobApplications.findFirst({
        where: (applications, { and, eq, ne }) => and(
          eq(applications.jobId, jobId),
          eq(applications.userId, req.user!.id),
          ne(applications.status, 'withdrawn')
        )
      });

      if (existingApplication) {
        return res.status(400).json({ error: "Already applied to this job" });
      }

      // Create application
      const [application] = await db
        .insert(jobApplications)
        .values({
          jobId,
          userId: req.user.id,
          status: 'applied',
          appliedAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      res.json(application);
    } catch (error) {
      console.error('Error in POST /api/jobs/:jobId/apply:', error);
      res.status(500).json({
        error: "Failed to submit application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get job applicant counts (separate endpoint)
  app.get("/api/jobs/counts", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user?.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to view applicant counts" });
      }

      const counts = await db.execute(sql`
        SELECT 
          j.id AS job_id,
          j.title AS job_title,
          COUNT(CASE WHEN ja.status != 'withdrawn' THEN ja.id END) AS applicant_count
        FROM 
          jobs j
          LEFT JOIN job_applications ja ON ja.job_id = j.id
        WHERE 
          j.hospital_id = ${req.user.hospitalId}
        GROUP BY 
          j.id, j.title
        ORDER BY 
          applicant_count DESC
      `);

      res.json(counts.rows);
    } catch (error) {
      console.error('Error fetching job counts:', error);
      res.status(500).json({
        error: "Failed to fetch job counts",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get all applications across all jobs
  app.get("/api/applications/all", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user?.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to view applicants" });
      }

      const applications = await db.select({
        id: jobApplications.id,
        status: jobApplications.status,
        appliedAt: jobApplications.appliedAt,
        updatedAt: jobApplications.updatedAt,
        user: {
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          yearsOfExperience: users.yearsOfExperience,
          specialties: users.specialties,
          certifications: users.certifications
        },
        job: {
          id: jobs.id,
          title: jobs.title
        }
      })
        .from(jobApplications)
        .innerJoin(jobs, eq(jobApplications.jobId, jobs.id))
        .innerJoin(users, eq(jobApplications.userId, users.id))
        .where(eq(jobs.hospitalId, req.user.hospitalId))
        .orderBy(desc(jobApplications.updatedAt));

      res.json(applications);
    } catch (error) {
      console.error('Error fetching all applications:', error);
      res.status(500).json({
        error: "Failed to fetch applications",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get credential categories
  app.get("/api/credential-categories", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const categories = await db.query.credentialCategories.findMany({
        orderBy: [credentialCategories.displayOrder],
      });

      res.json(categories);
    } catch (error) {
      console.error('Error fetching credential categories:', error);
      res.status(500).json({
        error: "Failed to fetch credential categories",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get user credentials
  app.get("/api/credentials", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userCredentials = await db.query.credentials.findMany({
        where: eq(credentials.userId, req.user!.id),
        with: {
          documents: true,
          category: true
        },
        orderBy: [credentials.updatedAt]
      });

      res.json(userCredentials);
    } catch (error) {
      console.error('Error fetching credentials:', error);
      res.status(500).json({
        error: "Failed to fetch credentials",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create or update credential
  app.post("/api/credentials", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const {
        categoryId,
        title,
        description,
        issuingAuthority,
        issueDate,
        expirationDate,
        identifier
      } = req.body;

      const [credential] = await db.insert(credentials)
        .values({
          userId: req.user!.id,
          categoryId,
          title,
          description,
          issuingAuthority,
          issueDate: issueDate ? new Date(issueDate) : null,
          expirationDate: expirationDate ? new Date(expirationDate) : null,
          identifier,
          status: credentialStatusEnum.enumValues[0], // "pending"
          verificationStatus: verificationStatusEnum.enumValues[0], // "pending"
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();

      res.status(201).json(credential);
    } catch (error) {
      console.error('Error creating credential:', error);
      res.status(500).json({
        error: "Failed to create credential",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update credential status
  app.patch("/api/credentials/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const credentialId = parseInt(req.params.id);
      if (isNaN(credentialId)) {
        return res.status(400).json({ error: "Invalid credential ID" });
      }

      const { status } = req.body;

      // Verify status is valid
      if (!credentialStatusEnum.enumValues.includes(status)) {
        return res.status(400).json({ error: "Invalid status value" });
      }

      const [updatedCredential] = await db.update(credentials)
        .set({
          status,
          updatedAt: new Date()
        })
        .where(and(
          eq(credentials.id, credentialId),
          eq(credentials.userId, req.user!.id)
        ))
        .returning();

      if (!updatedCredential) {
        return res.status(404).json({ error: "Credential not found" });
      }

      res.json(updatedCredential);
    } catch (error) {
      console.error('Error updating credential:', error);
      res.status(500).json({
        error: "Failed to update credential",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Configure multer for memory storage
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB limit
    },
  });

  // Add document upload endpoint
  app.post(
    "/api/credentials/:credentialId/documents",
    upload.single('file'),
    async (req, res) => {
      try {
        if (!req.isAuthenticated()) {
          return res.status(401).json({ error: "Not authenticated" });
        }

        const credentialId = parseInt(req.params.credentialId);
        if (isNaN(credentialId)) {
          return res.status(400).json({ error: "Invalid credential ID" });
        }

        if (!req.file) {
          return res.status(400).json({ error: "No file uploaded" });
        }

        const documentType = req.body.documentType as typeof documentTypeEnum.enumValues[number];
        if (!documentTypeEnum.enumValues.includes(documentType)) {
          return res.status(400).json({ error: "Invalid document type" });
        }

        // Upload to Azure Blob Storage
        const uploadResult = await uploadDocument({
          buffer: req.file.buffer,
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
        });

        // Create document record in database
        const [document] = await db.insert(credentialDocuments)
          .values({
            credentialId,
            documentType,
            fileName: req.file.originalname,
            mimeType: req.file.mimetype,
            fileSize: req.file.size,
            blobContainer: uploadResult.blobContainer,
            blobPath: uploadResult.blobPath,
            uploadedBy: req.user.id,
            verificationStatus: verificationStatusEnum.enumValues[0], // pending
            metadata: {
              originalFileName: req.file.originalname,
              uploadDate: uploadResult.uploadDate
            },
            createdAt: new Date(),
            updatedAt: new Date()
          })
          .returning();

        res.status(201).json(document);
      } catch (error) {
        console.error('Error uploading document:', error);
        res.status(500).json({
          error: "Failed to upload document",
          details: error instanceof Error ? error.message : String(error)
        });
      }
    }
  );

  // Add document download/view endpoint
  app.get("/api/documents/:documentId/view", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const documentId = parseInt(req.params.documentId);
      if (isNaN(documentId)) {
        return res.status(400).json({ error: "Invalid document ID" });
      }

      // Get document details from database
      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, documentId),
        with: {
          credential: true
        }
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Verify document owner
      if (document.credential.userId !== req.user.id) {
        return res.status(403).json({ error: "Not authorized to view this document" });
      }

      // Verify blob still exists
      const blobExists = await verifyBlobExists(document.blobPath);
      if (!blobExists) {
        return res.status(404).json({ error: "Document file not found in storage" });
      }

      // Generate temporary SAS URL for viewing
      const sasUrl = await generateSasUrl(document.blobPath, 60); // 60 minutes expiry
      res.json({ url: sasUrl });
    } catch (error) {
      console.error('Error generating document view URL:', error);
      res.status(500).json({
        error: "Failed to generate document view URL",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add document download endpoint
  app.get("/api/documents/:documentId/download", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const documentId = parseInt(req.params.documentId);
      if (isNaN(documentId)) {
        return res.status(400).json({ error: "Invalid document ID" });
      }

      // Get document metadata from database
      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, documentId),
        with: {
          credential: {
            with: {
              user: true
            }
          }
        }
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Check if user has access to this document
      if (document.credential.userId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: "Not authorized to access this document" });
      }

      // Generate SAS URL for secure download
      const downloadUrl = await generateSasUrl(document.blobUrl);

      res.json({ downloadUrl });
    } catch (error) {
      console.error('Error generating download URL:', error);
      res.status(500).json({
        error: "Failed to generate download URL",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get credential documents
  app.get("/api/credentials/:id/documents", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const credentialId = parseInt(req.params.id);
      if (isNaN(credentialId)) {
        return res.status(400).json({ error: "Invalid credential ID" });
      }

      // Verify credential belongs to user
      const [credential] = await db.select()
        .from(credentials)
        .where(and(
          eq(credentials.id, credentialId),
          eq(credentials.userId, req.user!.id)
        ))
        .limit(1);

      if (!credential) {
        return res.status(404).json({ error: "Credential not found" });
      }

      const documents = await db.query.credentialDocuments.findMany({
        where: eq(credentialDocuments.credentialId, credentialId),
        orderBy: [credentialDocuments.createdAt]
      });

      res.json(documents);
    } catch (error) {
      console.error('Error fetching documents:', error);
      res.status(500).json({
        error: "Failed to fetch documents",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add document view endpoint that returns a SAS URL
  app.get("/api/credentials/:credentialId/documents/:documentId/view", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const credentialId = parseInt(req.params.credentialId);
      const documentId = parseInt(req.params.documentId);

      if (isNaN(credentialId) || isNaN(documentId)) {
        return res.status(400).json({ error: "Invalid credential or document ID" });
      }

      // Get the document record
      const [document] = await db.query.credentialDocuments.findMany({
        where: and(
          eq(credentialDocuments.id, documentId),
          eq(credentialDocuments.credentialId, credentialId)
        ),
        with: {
          credential: {
            where: eq(credentials.userId, req.user!.id)
          }
        }
      });

      if (!document || !document.credential) {
        return res.status(404).json({ error: "Document not found or unauthorized" });
      }

      // Generate a SAS URL that expires in 15 minutes
      const sasUrl = await generateSasUrl(document.blobUrl, 15);

      res.json({ sasUrl });
    } catch (error) {
      console.error('Error generating document view URL:', error);
      res.status(500).json({
        error: "Failed to generate document view URL",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Serve static files with proper MIME types
  const uploadsDir = path.join(process.cwd(), 'uploads', 'credentials');
  fs.mkdirSync(uploadsDir, { recursive: true });

  app.use('/uploads/credentials', express.static(uploadsDir, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.pdf')) {
        res.setHeader('Content-Type', 'application/pdf');
      } else if (filePath.match(/\.(jpg|jpeg|png|gif)$/i)) {
        res.setHeader('Content-Type', 'image/*');
      } else if (filePath.match(/\.(doc|docx)$/i)) {
        res.setHeader('Content-Type', 'application/msword');
      }
    }
  }));

  // Add test endpoint for Azure storage verification
  app.get("/api/storage-test", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Try to verify the existing blob
      const existingBlobPath = "2025/1/ad7ff8a9-acec-4804-ad1d-34b0c37a1982-Nelson DL Back.jpg";
      const exists = await verifyBlobExists(existingBlobPath);

      // Get container status
      const container = await ensureContainer();
      const containerExists = await container.exists();

      res.json({
        azureConnected: true,
        containerExists,
        existingBlobAccessible: exists,
        blobPath: existingBlobPath
      });
    } catch (error) {
      console.error('Storage test error:', error);
      res.status(500).json({
        error: "Storage test failed",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

// Available cities with correct coordinates
const AVAILABLE_CITIES = [
  { name: "New York", coordinates: { lat: 40.7128, lng: -74.0060 } },
  { name: "Boston", coordinates: { lat: 42.3601, lng: -71.0589 } },
  { name: "Philadelphia", coordinates: { lat: 39.9526, lng: -75.1652 } },
1787:  { name: "Baltimore", coordinates: { lat: 39.2904, lng: -76.6122 } },
1788:  { name: "Cleveland", coordinates: { lat: 41.4993, lng: -81.6944 } },
1789:  { name: "Chicago", coordinates: { lat: 41.8781, lng: -87.6298 } },
1790:  { name: "Rochester", coordinates: { lat: 44.0121, lng: -92.4802 } },
1791:  { name: "Nashville", coordinates: { lat: 36.1627, lng: -86.7816 } },
1792:  { name: "Houston", coordinates: { lat: 29.7604, lng: -95.3698 } },
1793:  {name: "Miami", coordinates: { lat: 25.7617, lng: -80.1918 } },
1794:  { name: "Denver", coordinates: { lat: 39.7392, lng: -104.9903 } },
1795:  { name: "Seattle", coordinates: { lat: 47.6062, lng: -122.3321 } },
1796:  { name: "San Francisco", coordinates: { lat: 37.7749, lng: -122.4194 } },
1797:  { name: "Los Angeles", coordinates: { lat: 34.0522, lng: -118.2437 } }
1798:];
1799:
1800:// Base salary ranges and shift multipliers
1801:const baseSalaryRanges = {
1802:  'Critical Care': { min: 3200, max: 4000 },
1803:  'Emergency': { min: 3000, max: 3800 },
1804:  'Pediatrics': { min: 2800, max: 3600 },
1805:  'Oncology': { min: 3000, max: 3800 },
1806:  'Cardiology': { min: 3200, max: 4000 },
1807:  'Neurology': { min: 3100, max: 3900 },
1808:  'Surgery': { min: 3300, max: 4100 },
1809:  'Research': { min: 2900, max: 3700 },
1810:  'Orthopedics': { min: 3100, max: 3900 },
1811:  'Transplant': { min: 3400, max: 4200 }
1812:} as const;
1813:
1814:const shiftMultipliers = {
1815:  'day': 1.0,
1816:  'night': 1.15,
1817:  'swing': 1.1,
1818:  'rotating': 1.12,
1819:  'on_call': 0.9,
1820:  'all': 1.05
1821:} as const;
1822:}