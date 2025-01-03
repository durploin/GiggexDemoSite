import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import { setupAuth } from "./auth";
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import multer from "multer";
import {
  jobs,
  users,
  hospitals,
  jobApplications,
  shiftTypeEnum,
  credentialCategories,
  credentials,
  credentialDocuments,
  credentialStatusEnum,
  verificationStatusEnum,
  documentTypeEnum
} from "@db/schema";
import { eq, sql, ne, and, desc } from "drizzle-orm";
import { uploadDocument, generateSasUrl } from "./services/azure-storage";

// Helper function to check if Azure storage is enabled
function isAzureStorageEnabled() {
  return !!process.env.AZURE_STORAGE_CONNECTION_STRING;
}

export function registerRoutes(app: Express): Server {
  // Ensure uploads directory exists
  const uploadsDir = path.join(process.cwd(), 'uploads', 'credentials');
  fs.mkdir(uploadsDir, { recursive: true }).catch(console.error);

  // Serve static files from uploads directory with proper MIME types
  app.use('/uploads/credentials', express.static(path.join(process.cwd(), 'uploads', 'credentials'), {
    setHeaders: (res, filePath) => {
      console.log('Serving file:', filePath);
      if (filePath.endsWith('.pdf')) {
        res.setHeader('Content-Type', 'application/pdf');
      } else if (filePath.match(/\.(jpg|jpeg|png|gif)$/i)) {
        res.setHeader('Content-Type', 'image/jpeg');
      } else if (filePath.match(/\.(doc|docx)$/i)) {
        res.setHeader('Content-Type', 'application/msword');
      }
    }
  }));

  // Configure multer for file uploads
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 10 * 1024 * 1024 // 10MB limit
    }
  });

  // Document upload endpoint
  app.post("/api/credentials/:credentialId/documents", upload.single('file'), async (req, res) => {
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

      let fileUrl;
      let storagePath;
      let azureStorageInfo = null;

      // Try Azure upload first if configured
      if (isAzureStorageEnabled()) {
        try {
          console.log('Attempting Azure upload...');
          azureStorageInfo = await uploadDocument(req.file);
          fileUrl = azureStorageInfo.blobUrl;
          storagePath = azureStorageInfo.blobPath;
          console.log('Azure upload successful:', azureStorageInfo);
        } catch (error) {
          console.error('Azure upload failed, falling back to local storage:', error);
        }
      }

      // Fall back to local storage if Azure upload failed or not configured
      if (!fileUrl) {
        const uniqueId = uuidv4();
        const fileName = `${uniqueId}-${req.file.originalname}`;
        storagePath = path.join('uploads', 'credentials', fileName);
        const fullPath = path.join(process.cwd(), storagePath);
        fileUrl = `/uploads/credentials/${fileName}`;

        // Ensure directory exists and save file locally
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.writeFile(fullPath, req.file.buffer);

        console.log('File saved locally:', {
          fileName,
          storagePath,
          fileUrl,
          size: req.file.size
        });
      }

      // Create document record
      const [document] = await db.insert(credentialDocuments)
        .values({
          credentialId,
          documentType: req.body.documentType as typeof documentTypeEnum.enumValues[number] || 'other',
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          fileUrl: fileUrl,
          storagePath: storagePath,
          uploadedBy: req.user.id,
          verificationStatus: 'pending',
          metadata: {
            originalFileName: req.file.originalname,
            uploadDate: new Date().toISOString(),
            storageType: azureStorageInfo ? 'azure' : 'local'
          },
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();

      console.log('Document record created:', {
        id: document.id,
        credentialId,
        fileName: document.fileName,
        fileUrl: document.fileUrl,
        storagePath: document.storagePath
      });

      res.status(201).json(document);
    } catch (error) {
      console.error('Error uploading document:', error);
      res.status(500).json({
        error: "Failed to upload document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Document viewing endpoint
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

      // Fetch document record
      const document = await db.query.credentialDocuments.findFirst({
        where: and(
          eq(credentialDocuments.id, documentId),
          eq(credentialDocuments.credentialId, credentialId)
        ),
        with: {
          credential: true
        }
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Check if document is stored in Azure
      const isAzureDocument = document.metadata?.storageType === 'azure';

      if (isAzureDocument && isAzureStorageEnabled()) {
        try {
          // Generate a temporary SAS URL for viewing
          const sasUrl = await generateSasUrl(document.storagePath, {
            permissions: 'read',
            expiresInMinutes: 60
          });
          return res.json({ viewUrl: sasUrl });
        } catch (error) {
          console.error('Error generating Azure SAS URL:', error);
          return res.status(500).json({
            error: "Failed to generate document view URL",
            details: error instanceof Error ? error.message : String(error)
          });
        }
      } else {
        // For local files, return the local URL
        return res.json({ viewUrl: document.fileUrl });
      }
    } catch (error) {
      console.error('Error in document view endpoint:', error);
      res.status(500).json({
        error: "Failed to process document view request",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  setupAuth(app);
  // Basic health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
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

      // Hospital staff sees jobs from their hospital with applicant count
      if (req.user?.role === 'hospital_recruiter') {
        const jobsResult = await db.query.jobs.findMany({
          where: req.user.hospitalId ? eq(jobs.hospitalId, req.user.hospitalId) : undefined,
          with: {
            hospital: true,
            applications: {
              where: ne(jobApplications.status, 'withdrawn'),
              with: {
                user: {
                  columns: {
                    id: true,
                    fullName: true,
                    email: true,
                    specialties: true,
                    yearsOfExperience: true,
                    certifications: true
                  }
                }
              }
            }
          }
        });

        console.log('Jobs with applications:', jobsResult.map(job => ({
          id: job.id,
          title: job.title,
          applicationCount: job.applications?.length
        })));

        return res.json(jobsResult);
      }
      // Nurses see filtered jobs based on location
      else if (req.user?.role === 'nurse') {
        const { lat, lng, radius } = req.query;
        const userLat = parseFloat(lat as string);
        const userLng = parseFloat(lng as string);
        const searchRadius = parseFloat(radius as string) || 50;

        if (isNaN(userLat) || isNaN(userLng)) {
          return res.status(400).json({
            error: "Invalid parameters",
            details: { lat, lng, radius },
          });
        }

        const allJobs = await db.query.jobs.findMany({
          with: {
            hospital: true
          },
          where: eq(jobs.status, 'open')
        });

        const filteredJobs = allJobs.filter(job => {
          if (!job.hospital?.location) return false;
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

      console.log('Fetched applicants:', {
        jobId,
        applicantCount: applicants.length,
        jobTitle: applicants[0]?.job?.title,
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
                status: 'applied', //Random status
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

      console.log('Fetched all applications:', {
        count: applications.length,
        applications: applications.map(a => ({
          id: a.id,
          status: a.status,
          jobTitle: a.job.title
        }))
      });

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
  const upload2 = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 10 * 1024 * 1024 // Limit file size to 10MB
    }
  });

  // Update the document upload endpoint
  app.post("/api/credentials/:credentialId/documents", upload2.single('file'), async (req, res) => {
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

      const documentType = req.body.documentType as (typeof documentTypeEnum.enumValues)[number];
      if (!documentTypeEnum.enumValues.includes(documentType)) {
        return res.status(400).json({ error: "Invalid document type" });
      }

      // Generate a unique filename
      const uniqueId = uuidv4();
      const fileName = `${uniqueId}-${req.file.originalname}`;
      const storagePath = path.join('uploads', 'credentials', fileName);
      const fullPath = path.join(process.cwd(), storagePath);

      // Ensure the directory exists
      await fs.mkdir(path.dirname(fullPath), { recursive: true });

      // Save the file
      await fs.writeFile(fullPath, req.file.buffer);
      console.log('File saved locally:', { fileName, storagePath });

      // Create document record with file_url pointing to local path
      const [document] = await db.insert(credentialDocuments)
        .values({
          credentialId,
          documentType,
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          fileUrl: `/uploads/credentials/${fileName}`,  // Set the file_url to the local path
          storage_path: storagePath,
          uploadedBy: req.user.id,
          verificationStatus: 'pending',
          metadata: {
            originalFileName: req.file.originalname,
            uploadDate: new Date().toISOString()
          },
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();

      console.log('Document record created:', {
        id: document.id,
        credentialId,
        fileName,
        storagePath
      });

      res.status(201).json(document);
    } catch (error) {
      console.error('Error uploading document:', error);
      res.status(500).json({
        error: "Failed to upload document",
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

  // Add document viewing endpoint that generates SAS URLs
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

      // Get document from database
      const [document] = await db.select()
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.id, documentId),
          eq(credentialDocuments.credentialId, credentialId)
        ))
        .limit(1);

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Check if user has access to this document
      const [credential] = await db.select()
        .from(credentials)
        .where(eq(credentials.id, credentialId))
        .limit(1);

      if (!credential || credential.userId !== req.user.id) {
        return res.status(403).json({ error: "Not authorized to view this document" });
      }

      // Generate SAS URL that expires in 15 minutes
      const sasUrl = await generateSasUrl(document.fileUrl, 15);

      res.json({
        documentId: document.id,
        fileName: document.fileName,
        mimeType: document.mimeType,
        viewUrl: sasUrl
      });
    } catch (error) {
      console.error("Error getting document:", error);
      res.status(500).json({
        error: "Failed to get document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update the document view endpoint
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

      console.log('Document view request:', { credentialId, documentId, userId: req.user.id });

      // Fetch the document to verify ownership
      const document = await db.query.credentialDocuments.findFirst({
        where: and(
          eq(credentialDocuments.id, documentId),
          eq(credentialDocuments.credentialId, credentialId)
        ),
        with: {
          credential: {
            columns: {
              userId: true
            }
          }
        }
      });

      if (!document) {
        console.log('Document not found:', { documentId, credentialId });
        return res.status(404).json({ error: "Document not found" });
      }

      if (!document.credential || document.credential.userId !== req.user.id) {
        console.log('Unauthorized document access:', {
          documentId,
          credentialId,
          documentUserId: document.credential?.userId,
          requestUserId: req.user.id
        });
        return res.status(403).json({ error: "Not authorized to view this document" });
      }

      // First try to serve from local storage path
      if (document.storage_path) {
        const localPath = `/${document.storage_path}`;
        console.log('Serving document from local storage:', { documentId, localPath });
        return res.json({ viewUrl: localPath });
      }

      // If no local path but we have Azure blob path, try to serve from Azure
      if (document.blob_path && isAzureStorageEnabled()) {
        try {
          const viewUrl = await generateSasUrl(document.blob_path, {
            permissions: 'read',
            expiresInMinutes: 15
          });

          console.log('Generated Azure SAS URL:', {
            documentId,
            blob_path: document.blob_path,
            urlGenerated: true
          });

          return res.json({ viewUrl });
        } catch (error) {
          console.error('Failed to generate SAS URL:', error);
        }
      }

      // If we get here, we don't have a valid path to serve the document from
      return res.status(404).json({ error: "Document file not found" });

    } catch (error) {
      console.error('Error serving document:', error);
      res.status(500).json({
        error: "Failed to serve document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Keep existing routes
  const AVAILABLE_CITIES = [
    { name: "San Francisco", coordinates: { lat: 37.7749, lng: -122.4194 } },
    { name: "Los Angeles", coordinates: { lat: 34.0522, lng: -118.2437 } },
    { name: "New York", coordinates: { lat: 40.7128, lng: -74.0060 } },
    { name: "Boston", coordinates: { lat: 42.3601, lng: -71.0589 } },
    { name: "Cleveland", coordinates: { lat: 41.4993, lng: -81.6944 } },
    { name: "Chicago", coordinates: { lat: 41.8781, lng: -87.6298 } },
    { name: "Rochester", coordinates: { lat: 44.0121, lng: -92.4802 } },
    { name: "Nashville", coordinates: { lat: 36.1627, lng: -86.7816 } },
    { name: "Houston", coordinates: { lat: 29.7604, lng: -95.3698 } },
    { name: "Miami", coordinates: { lat: 25.7617, lng: -80.1918 } },
    { name: "Denver", coordinates: { lat: 39.7392, lng: -104.9903 } },
    { name: "Seattle", coordinates: { lat: 47.6062, lng: -122.3321 } },
    { name: "Portland", coordinates: { lat: 45.5155, lng: -122.6789 } },
    { name: "Austin", coordinates: { lat: 30.2672, lng: -97.7431 } },
    { name: "Phoenix", coordinates: { lat: 33.4484, lng: -112.0740 } }
  ];

  // Helper function to calculate distance between two points
  function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 3959; // Earth's radius in miles
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  const httpServer = createServer(app);
  return httpServer;
}