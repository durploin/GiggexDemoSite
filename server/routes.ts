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
  specialties,
  professions,
  professionSpecialties,
  jobListings,
  jobs,
  users,
  hospitals,
  jobApplications,
  cities,
  credentials,
  credentialCategories,
  credentialDocuments,
  userSpecialties,
  type InsertHospital,
} from "@db/schema";
import { eq, sql, ne, and, desc, or, inArray } from "drizzle-orm";
import { submitDocumentForProcessing } from "./services/documentProcessing";
import fs from 'fs';
import { createReadStream } from 'fs';
import { getDocumentProcessingStatus } from "./services/documentProcessing";
import { uploadDocument, generateSasUrl, deleteDocument } from "./services/azure-storage";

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

  // Get specialties for a profession
  app.get("/api/professions/:professionId/specialties", async (req, res) => {
    try {
      const professionId = parseInt(req.params.professionId);

      if (isNaN(professionId)) {
        return res.status(400).json({ error: "Invalid profession ID" });
      }

      // Get specialties for the profession with nested relations
      const professionData = await db.query.professions.findFirst({
        where: eq(professions.id, professionId),
        with: {
          specialties: {
            with: {
              specialty: true
            }
          }
        }
      });

      if (!professionData) {
        return res.status(404).json({ error: "Profession not found" });
      }

      // Map the data to a simpler format
      const formattedSpecialties = professionData.specialties.map(ps => ({
        id: ps.specialty.id,
        name: ps.specialty.name
      }));

      res.json(formattedSpecialties);
    } catch (error) {
      console.error('Error fetching specialties:', error);
      res.status(500).json({
        error: "Failed to fetch specialties",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Delete credential endpoint
  app.delete("/api/credentials/:credentialId/documents/:documentId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const credentialId = parseInt(req.params.credentialId);
      const documentId = parseInt(req.params.documentId);

      if (isNaN(credentialId) || isNaN(documentId)) {
        return res.status(400).json({ error: "Invalid credential or document ID" });
      }

      // Verify document exists and belongs to the user's credential
      const document = await db.query.credentialDocuments.findFirst({
        where: and(
          eq(credentialDocuments.id, documentId),
          eq(credentialDocuments.credentialId, credentialId),
          eq(credentialDocuments.uploadedBy, req.user!.id)
        ),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found or unauthorized" });
      }

      // Delete the document from storage and database
      if (document.blobPath) {
        await deleteDocument(document.blobPath);
      }

      await db.delete(credentialDocuments)
        .where(eq(credentialDocuments.id, documentId));

      res.json({ message: "Document deleted successfully" });
    } catch (error) {
      console.error('Error deleting document:', error);
      res.status(500).json({
        error: "Failed to delete document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get available cities
  app.get("/api/cities", async (req, res) => {
    try {
      const availableCities = await db.query.cities.findMany({
        orderBy: [cities.name]
      });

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
            eq(jobListings.hospitalId, parseInt(hospitalId as string))
          ),
          with: {
            hospital: true,
            applications: {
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
          },
          orderBy: [desc(jobListings.postedAt)]
        });

        return res.json(hospitalJobs);
      }

      // Default: return all jobs with applications if no search parameters
      console.log('Fetching all jobs with applications');
      const allJobs = await db.query.jobListings.findMany({
        with: {
          hospital: true,
          applications: {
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


  // Create a new job with hospital association
  app.post("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      const { title, description, salary, duration, specialty, requirements } = req.body;

      // Create the job
      const [newJob] = await db.insert(jobListings)
        .values({
          title,
          description,
          salary,
          duration,
          specialty,
          requirements,
          hospitalId: req.user.hospitalId!,
          postedBy: req.user.id,
          status: 'open',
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

  // Add job application endpoint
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
        where: eq(jobListings.id, jobId),
      });

      if (!job) {
        return res.status(404).json({ error: "Job not found" });
      }

      if (job.status !== 'open') {
        return res.status(400).json({ error: "This job is no longer accepting applications" });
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
      const { coverLetter, startDate } = req.body;
      const [application] = await db.insert(jobApplications)
        .values({
          jobId,
          userId: req.user!.id,
          status: 'pending',
          coverLetter,
          startDate: startDate ? new Date(startDate) : null,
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

      // For regular users, show only their own applications
      // For admin users, show all applications for jobs at their hospital
      const applications = await db.select({
        id: jobApplications.id,
        status: jobApplications.status,
        appliedAt: jobApplications.appliedAt,
        updatedAt: jobApplications.updatedAt,
        coverLetter: jobApplications.coverLetter,
        startDate: jobApplications.startDate,
        jobId: jobApplications.jobId,
        userId: jobApplications.userId,
        jobTitle: jobListings.title,
        jobDescription: jobListings.description,
        salary: jobListings.salary,
        duration: jobListings.duration,
        specialty: jobListings.specialty,
        requirements: jobListings.requirements,
        shiftType: jobListings.shiftType,
        jobStatus: jobListings.status,
        jobPostedAt: jobListings.postedAt,
        hospitalId: hospitals.id,
        hospitalName: hospitals.name
      })
        .from(jobApplications)
        .innerJoin(jobListings, eq(jobApplications.jobId, jobListings.id))
        .innerJoin(hospitals, eq(jobListings.hospitalId, hospitals.id))
        .where(
          isAdmin
            ? eq(jobListings.hospitalId, req.user.hospitalId!)
            : eq(jobApplications.userId, req.user.id)
        )
        .orderBy(desc(jobApplications.updatedAt));

      // Include user details for each application
      const applicationsWithUsers = await Promise.all(
        applications.map(async (app) => {
          const [user] = await db
            .select({
              id: users.id,
              fullName: users.fullName,
              email: users.email,
              yearsOfExperience: users.yearsOfExperience,
              certifications: users.certifications,
              specialties: users.specialties
            })
            .from(users)
            .where(eq(users.id, app.userId))
            .limit(1);

          return {
            id: app.id,
            status: app.status,
            appliedAt: app.appliedAt,
            updatedAt: app.updatedAt,
            coverLetter: app.coverLetter,
            startDate: app.startDate,
            jobId: app.jobId,
            applicant: user,
            job: {
              id: app.jobId,
              title: app.jobTitle,
              description: app.jobDescription,
              salary: app.salary,
              duration: app.duration,
              specialty: app.specialty,
              requirements: app.requirements,
              status: app.jobStatus,
              shiftType: app.shiftType,
              postedAt: app.jobPostedAt,
              hospital: {
                id: app.hospitalId,
                name: app.hospitalName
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

  // Add withdrawal endpoint for applications - ADDED NEW ENDPOINT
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

  // Document serving endpoint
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

      // Verify document exists and belongs to the user's credential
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
        return res.status(404).json({ error: "Document not found" });
      }

      if (document.credential.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to access this document" });
      }

      // Check if blobPath exists
      if (!document.blobPath) {
        return res.status(404).json({ error: "Document file not found" });
      }

      // Generate SAS URL for the document
      const sasUrl = await generateSasUrl(document.blobPath);
      if (!sasUrl) {
        return res.status(500).json({ error: "Failed to generate document access URL" });
      }

      res.json({ url: sasUrl });

    } catch (error) {
      console.error('Error serving document:', error);
      res.status(500).json({
        error: "Failed to serve document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add professions endpoint
  app.get("/api/professions", async (req, res) => {
    try {
      const allProfessions = await db.query.professions.findMany({
        orderBy: [professions.name]
      });
      res.json(allProfessions);
    } catch (error) {
      console.error('Error fetching professions:', error);
      res.status(500).json({
        error: "Failed to fetch professions",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Document metadata endpoint
  app.get("/api/credentials/:credentialId/documents/:documentId/metadata", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const documentId = parseInt(req.params.documentId);
      if (isNaN(documentId)) {
        return res.status(400).json({ error: "Invalid document ID" });
      }

      // Verify document ownership
      const document = await db.query.credentialDocuments.findFirst({
        where: and(
          eq(credentialDocuments.id, documentId),
          eq(credentialDocuments.uploadedBy, req.user!.id)
        ),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found or unauthorized" });
      }

      res.json({
        id: document.id,
        fileName: document.fileName,
        documentType: document.documentType,
        verificationStatus: document.verificationStatus,
        metadata: document.metadata,
        uploadedAt: document.createdAt,
        extractedData: document.metadata?.ocrResults || null
      });
    } catch (error) {
      console.error('Error fetching document metadata:', error);
      res.status(500).json({
        error: "Failed to fetch document metadata",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Document viewing endpoint with SAS URL
  app.get("/api/credentials/:credentialId/documents/:documentId/view", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const documentId = parseInt(req.params.documentId);
      if (isNaN(documentId)) {
        return res.status(400).json({ error: "Invalid document ID" });
      }

      // Verify document ownership
      const document = await db.query.credentialDocuments.findFirst({
        where: and(
          eq(credentialDocuments.id, documentId),
          eq(credentialDocuments.uploadedBy, req.user!.id)
        ),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found or unauthorized" });
      }

      if (!document.blobPath) {
        return res.status(404).json({ error: "Document file not found" });
      }

      // Generate a temporary SAS URL for viewing
      const sasUrl = await generateSasUrl(document.blobPath, {
        permissions: 'read',
        expiresInMinutes: 60 // URL expires in 1 hour
      });

      res.json({
        documentId: document.id,
        documentName: document.fileName,
        sasUrl
      });
    } catch (error) {
      console.error('Error generating document view URL:', error);
      res.status(500).json({
        error: "Failed to generate document view URL",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Ensure uploads directory exists
  const uploadsDir = path.join(process.cwd(), 'uploads', 'credentials');
  try {
    fs.mkdirSync(uploadsDir, { recursive: true });
  } catch (err) {
    console.error('Error creating uploads directory:', err);
  }

  // Serve static files from uploads directory
  app.use('/uploads/credentials', express.static(path.join(process.cwd(), 'uploads', 'credentials')));

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}