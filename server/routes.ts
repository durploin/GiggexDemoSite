import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { db } from "@db";
import { jobs, users, hospitals, jobApplications, applicationStatusEnum } from "@db/schema";
import { eq, sql, ne, and } from "drizzle-orm";
import bcrypt from 'bcrypt';

export function registerRoutes(app: Express): Server {
  setupAuth(app);

  // Add test jobs endpoint
  app.post("/api/test/add-jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user?.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to add jobs" });
      }

      // First clear existing test data
      console.log('Clearing existing test data...');
      await db.delete(jobs);
      await db.delete(hospitals);
      console.log('Existing test data cleared');

      // Sample hospitals data with major medical centers across regions
      const sampleHospitals = [
        // West Coast
        {
          name: 'SF General Hospital',
          location: { lat: 37.7558, lng: -122.4449 },
          specialties: ['Emergency', 'Surgery', 'Critical Care', 'Trauma'],
          departments: ['Emergency', 'Surgery', 'ICU', 'Administration']
        },
        {
          name: 'UCLA Medical Center',
          location: { lat: 34.0663, lng: -118.4438 },
          specialties: ['Oncology', 'Neurology', 'Cardiology', 'Pediatrics'],
          departments: ['Oncology', 'Neurology', 'Cardiology', 'Pediatrics']
        },
        {
          name: 'Stanford Hospital',
          location: { lat: 37.4348, lng: -122.1750 },
          specialties: ['Research', 'Oncology', 'Neurology', 'Transplant'],
          departments: ['Research', 'Oncology', 'Neurology', 'Surgery']
        },
        // East Coast - New York Area
        {
          name: 'NY Presbyterian',
          location: { lat: 40.7644, lng: -73.9857 },
          specialties: ['Cardiology', 'Neurology', 'Oncology', 'Pediatrics'],
          departments: ['Cardiology', 'Neurology', 'Oncology', 'ICU']
        },
        {
          name: 'Mount Sinai Hospital',
          location: { lat: 40.7900, lng: -73.9527 },
          specialties: ['Surgery', 'Oncology', 'Transplant', 'Research'],
          departments: ['Surgery', 'Oncology', 'Research', 'ICU']
        },
        {
          name: 'NYU Langone Medical Center',
          location: { lat: 40.7421, lng: -73.9739 },
          specialties: ['Neurology', 'Orthopedics', 'Rehabilitation', 'Research'],
          departments: ['Neurology', 'Orthopedics', 'Research', 'ICU']
        },
        // South
        {
          name: 'Mayo Clinic Jacksonville',
          location: { lat: 30.2646, lng: -81.6512 },
          specialties: ['Research', 'Oncology', 'Cardiology', 'Neurology'],
          departments: ['Research', 'Oncology', 'Cardiology', 'ICU']
        },
        {
          name: 'Houston Methodist',
          location: { lat: 29.7107, lng: -95.3975 },
          specialties: ['Cardiology', 'Oncology', 'Transplant', 'Research'],
          departments: ['Cardiology', 'Oncology', 'Surgery', 'ICU']
        },
        // Midwest
        {
          name: 'Cleveland Clinic',
          location: { lat: 41.5024, lng: -81.6210 },
          specialties: ['Cardiology', 'Research', 'Surgery', 'Oncology'],
          departments: ['Cardiology', 'Research', 'Surgery', 'ICU']
        },
        {
          name: 'Mayo Clinic Rochester',
          location: { lat: 44.0225, lng: -92.4667 },
          specialties: ['Research', 'Surgery', 'Oncology', 'Transplant'],
          departments: ['Research', 'Surgery', 'Oncology', 'ICU']
        }
      ];

      const jobTemplates = [
        {
          title: "ICU Nurse",
          specialty: "Critical Care",
          requirements: "Minimum 2 years ICU experience, BLS and ACLS certification required",
          shiftType: shiftTypeEnum.enumValues[0] // day
        },
        {
          title: "ER Nurse",
          specialty: "Emergency",
          requirements: "Current ER experience, trauma certification preferred",
          shiftType: shiftTypeEnum.enumValues[1] // night
        },
        {
          title: "OR Nurse",
          specialty: "Surgery",
          requirements: "Surgical nursing experience, CNOR preferred",
          shiftType: shiftTypeEnum.enumValues[2] // swing
        },
        {
          title: "Pediatric Nurse",
          specialty: "Pediatrics",
          requirements: "Pediatric nursing experience, PALS certification required",
          shiftType: shiftTypeEnum.enumValues[3] // rotating
        },
        {
          title: "Cardiology Nurse",
          specialty: "Cardiology",
          requirements: "Cardiology experience, ACLS certification required",
          shiftType: shiftTypeEnum.enumValues[4] // on_call
        },
        {
          title: "Neurology Nurse",
          specialty: "Neurology",
          requirements: "Neurology experience, stroke care certification preferred",
          shiftType: shiftTypeEnum.enumValues[0] // day
        },
        {
          title: "Oncology Nurse",
          specialty: "Oncology",
          requirements: "Oncology experience, OCN certification preferred",
          shiftType: shiftTypeEnum.enumValues[1] // night
        }
      ];

      const createdJobs = [];

      for (const hospitalData of sampleHospitals) {
        try {
          console.log(`Creating hospital: ${hospitalData.name}`);
          const [hospital] = await db.insert(hospitals).values(hospitalData).returning();
          console.log(`Created hospital: ${hospital.name}`);

          // Create 8-12 jobs for this hospital
          const numJobs = Math.floor(Math.random() * 5) + 8; // 8 to 12 jobs
          console.log(`Creating ${numJobs} jobs for ${hospital.name}`);

          for (let i = 0; i < numJobs; i++) {
            const template = jobTemplates[i % jobTemplates.length];
            const salary = 85000 + Math.floor(Math.random() * 40000); // $85k to $125k
            const duration = ["8 weeks", "13 weeks", "26 weeks"][Math.floor(Math.random() * 3)];

            const jobData = {
              title: template.title,
              hospitalId: hospital.id,
              description: `Join our team as a ${template.title} at ${hospital.name}. We are seeking experienced nurses to provide excellent patient care.`,
              salary: salary.toString(),
              duration: duration,
              specialty: template.specialty,
              requirements: template.requirements,
              status: "open",
              shiftType: template.shiftType,
              postedBy: req.user.id,
              postedAt: new Date(),
              updatedAt: new Date()
            };

            const [createdJob] = await db.insert(jobs).values(jobData).returning();
            console.log(`Created job: ${createdJob.title} at ${hospital.name}`);
            createdJobs.push(createdJob);
          }
        } catch (hospitalError) {
          console.error(`Error processing hospital ${hospitalData.name}:`, hospitalError);
          throw hospitalError;
        }
      }

      res.status(201).json({
        message: "Sample jobs created successfully",
        jobsCreated: createdJobs.length,
        jobs: createdJobs
      });

    } catch (error) {
      console.error('Error in test jobs endpoint:', error);
      res.status(500).json({
        error: "Failed to add test jobs",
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

  // Get jobs (different view based on user role)
  app.get("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { lat, lng, radius } = req.query;

      // Hospital staff sees jobs from their hospital with applicant count
      if (req.user?.role === 'hospital_recruiter') {
        console.log('Fetching jobs for hospital recruiter:', {
          userId: req.user.id,
          hospitalId: req.user.hospitalId,
          role: req.user.role
        });

        const jobsResult = await db.query.jobs.findMany({
          where: req.user.hospitalId ? eq(jobs.hospitalId, req.user.hospitalId) : undefined,
          with: {
            hospital: true,
            applications: {
              where: ne(jobApplications.status, 'withdrawn')
            }
          }
        });

        // Map jobs to include application count
        const jobsWithCount = jobsResult.map(job => ({
          ...job,
          hospital: job.hospital,
          applicantCount: job.applications?.length || 0,
          applications: undefined // Remove the applications array from the response
        }));

        console.log('Hospital recruiter jobs:', {
          userId: req.user.id,
          hospitalId: req.user.hospitalId,
          role: req.user.role,
          jobCount: jobsWithCount.length,
          jobsWithApplications: jobsWithCount.map(j => ({
            jobId: j.id,
            title: j.title,
            applicantCount: j.applicantCount
          }))
        });

        return res.json(jobsWithCount);
      }
      // Nurses see filtered jobs based on location and preferences
      else if (req.user?.role === 'nurse') {
        const userLat = parseFloat(lat as string);
        const userLng = parseFloat(lng as string);
        const searchRadius = parseFloat(radius as string) || 50; // Default 50 mile radius

        if (isNaN(userLat) || isNaN(userLng)) {
          return res.status(400).json({
            error: "Invalid location parameters",
            details: { lat, lng }
          });
        }

        // Get all jobs with their hospital information
        const allJobs = await db.query.jobs.findMany({
          with: {
            hospital: true
          },
          where: eq(jobs.status, 'open')
        });

        // Filter jobs based on hospital location
        const filteredJobs = allJobs.filter(job => {
          if (!job.hospital?.location) {
            return false;
          }

          const distance = calculateDistance(
            userLat,
            userLng,
            job.hospital.location.lat,
            job.hospital.location.lng
          );

          return distance <= searchRadius;
        });

        return res.json(filteredJobs);
      }

      return res.status(403).json({ error: "Not authorized to view jobs" });
    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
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

      // Get the job with its applicants
      const applicants = await db.query.jobApplications.findMany({
        where: eq(jobApplications.jobId, jobId),
        with: {
          user: {
            columns: {
              id: true,
              fullName: true,
              email: true,
              yearsOfExperience: true,
              specialties: true,
              certifications: true
            }
          }
        }
      });

      console.log('Fetched applicants:', {
        jobId,
        applicantCount: applicants.length,
        applicants: applicants.map(a => ({
          id: a.id,
          userId: a.userId,
          status: a.status
        }))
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
      const userSpecialties = (req.user?.specialties || []) as string[];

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
                status: applicationStatusEnum.enumValues[Math.floor(Math.random() * 3)], // Random status
                notes: `Application from ${nurse.fullName} with ${nurse.yearsOfExperience} years of experience`,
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
        orderBy: [jobApplications.updatedAt, jobApplications.appliedAt]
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

      res.status(201).json(application);
    } catch (error) {
      console.error('Error in POST /api/jobs/:jobId/apply:', error);
      res.status(500).json({
        error: "Failed to submit application",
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

      // Get the job with its applicants
      const applicants = await db.query.jobApplications.findMany({
        where: eq(jobApplications.jobId, jobId),
        with: {
          user: {
            columns: {
              id: true,
              fullName: true,
              email: true,
              yearsOfExperience: true,
              specialties: true,
              certifications: true
            }
          }
        }
      });

      console.log('Fetched applicants:', {
        jobId,
        applicantCount: applicants.length,
        applicants: applicants.map(a => ({
          id: a.id,
          userId: a.userId,
          status: a.status
        }))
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

  // Get jobs (different view based on user role)
  app.get("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { lat, lng, radius } = req.query;

      // Hospital staff sees jobs from their hospital with applicant count
      if (req.user?.role === 'hospital_recruiter') {
        console.log('Fetching jobs for hospital recruiter:', {
          userId: req.user.id,
          hospitalId: req.user.hospitalId,
          role: req.user.role
        });

        const jobsResult = await db.query.jobs.findMany({
          where: req.user.hospitalId ? eq(jobs.hospitalId, req.user.hospitalId) : undefined,
          with: {
            hospital: true,
            applications: {
              where: ne(jobApplications.status, 'withdrawn')
            }
          }
        });

        // Map jobs to include application count
        const jobsWithCount = jobsResult.map(job => ({
          ...job,
          hospital: job.hospital,
          applicantCount: job.applications?.length || 0,
          applications: undefined // Remove the applications array from the response
        }));

        console.log('Hospital recruiter jobs:', {
          userId: req.user.id,
          hospitalId: req.user.hospitalId,
          role: req.user.role,
          jobCount: jobsWithCount.length,
          jobsWithApplications: jobsWithCount.map(j => ({
            jobId: j.id,
            title: j.title,
            applicantCount: j.applicantCount
          }))
        });

        return res.json(jobsWithCount);
      }
      // Nurses see filtered jobs based on location and preferences
      else if (req.user?.role === 'nurse') {
        const userLat = parseFloat(lat as string);
        const userLng = parseFloat(lng as string);
        const searchRadius = parseFloat(radius as string) || 50; // Default 50 mile radius

        if (isNaN(userLat) || isNaN(userLng)) {
          return res.status(400).json({
            error: "Invalid location parameters",
            details: { lat, lng }
          });
        }

        // Get all jobs with their hospital information
        const allJobs = await db.query.jobs.findMany({
          with: {
            hospital: true
          },
          where: eq(jobs.status, 'open')
        });

        // Filter jobs based on hospital location
        const filteredJobs = allJobs.filter(job => {
          if (!job.hospital?.location) {
            return false;
          }

          const distance = calculateDistance(
            userLat,
            userLng,
            job.hospital.location.lat,
            job.hospital.location.lng
          );

          return distance <= searchRadius;
        });

        return res.json(filteredJobs);
      }

      return res.status(403).json({ error: "Not authorized to view jobs" });
    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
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
      const userSpecialties = (req.user?.specialties || []) as string[];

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
                status: applicationStatusEnum.enumValues[Math.floor(Math.random() * 3)], // Random status
                notes: `Application from ${nurse.fullName} with ${nurse.yearsOfExperience} years of experience`,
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
        orderBy: [jobApplications.updatedAt, jobApplications.appliedAt]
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

  const httpServer = createServer(app);
  return httpServer;
}

// Available cities with their coordinates
const AVAILABLE_CITIES = [
  { name: "New York", coordinates: { lat: 40.7128, lng: -74.0060 } },
  { name: "Boston", coordinates: { lat: 42.3601, lng: -71.0589 } },
  { name: "Philadelphia", coordinates: { lat: 39.9526, lng: -75.1652 } },
  { name: "Baltimore", coordinates: { lat: 39.2904, lng: -76.6122 } },
  { name: "Cleveland", coordinates: { lat: 41.4993, lng: -81.6944 } },
  { name: "Chicago", coordinates: { lat: 41.8781, lng: -87.6298 } },
  { name: "Rochester", coordinates: { lat: 44.0121, lng: -92.4802 } },
  { name: "Nashville", coordinates: { lat: 36.1627, lng: -86.7816 } },
  { name: "Houston", coordinates: { lat: 29.7604, lng: -95.3698 } },
  { name: "Miami", coordinates: { lat: 25.7617, lng: -80.1918 } },
  { name: "Denver", coordinates: { lat: 39.7392, lng: -104.9903 } },
  { name: "Seattle", coordinates: { lat: 47.6062, lng: -122.3321 } },
  { name: "San Francisco", coordinates: { lat: 37.7749, lng: -122.4194 } },
  { name: "Los Angeles", coordinates: { lat: 34.0522, lng: -118.2437 } },
];

// Calculate distance between two points using Haversine formula
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}