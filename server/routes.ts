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
  app.delete("/api/credentials/:credentialId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const credentialId = parseInt(req.params.credentialId);
      if (isNaN(credentialId)) {
        return res.status(400).json({ error: "Invalid credential ID" });
      }

      // First verify the credential belongs to the user
      const credential = await db.query.credentials.findFirst({
        where: and(
          eq(credentials.id, credentialId),
          eq(credentials.userId, req.user!.id)
        ),
        with: {
          documents: true
        }
      });

      if (!credential) {
        return res.status(404).json({ error: "Credential not found or unauthorized" });
      }

      // Delete all associated documents from Azure storage
      for (const document of credential.documents) {
        if (document.blobPath) {
          const deleteResult = await deleteDocument(document.blobPath);
          if (!deleteResult.deleted && deleteResult.error) {
            console.log('Azure storage deletion warning:', deleteResult.error);
            // Continue with database deletion even if Azure deletion fails
          }
        }
      }

      // Delete all associated documents from database
      await db.delete(credentialDocuments)
        .where(eq(credentialDocuments.credentialId, credentialId));

      // Delete the credential
      await db.delete(credentials)
        .where(eq(credentials.id, credentialId));

      res.json({ message: "Credential and associated documents deleted successfully" });
    } catch (error) {
      console.error('Error deleting credential:', error);
      res.status(500).json({
        error: "Failed to delete credential",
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

  // Get jobs with location-based filtering
  app.get("/api/jobs", async (req, res) => {
    try {
      const { lat, lng, radius = 50, hospitalId } = req.query;

      // If only hospitalId is provided, get jobs from that hospital
      if (hospitalId && hospitalId !== "all") {
        const hospitalJobs = await db.query.jobListings.findMany({
          where: and(
            eq(jobListings.status, 'open'),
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
                    email: true
                  }
                }
              }
            }
          },
          orderBy: [desc(jobListings.postedAt)]
        });

        return res.json(hospitalJobs);
      }

      // If coordinates are provided, search by distance
      if (lat && lng) {
        const latFloat = parseFloat(lat as string);
        const lngFloat = parseFloat(lng as string);
        const searchRadius = parseFloat(radius as string) || 50;

        console.log('Searching jobs with coordinates:', { lat: latFloat, lng: lngFloat, searchRadius });

        // Calculate bounding box
        const latDegrees = searchRadius / 69;
        const lngDegrees = searchRadius / (69 * Math.cos(latFloat * Math.PI / 180));

        const minLat = latFloat - latDegrees;
        const maxLat = latFloat + latDegrees;
        const minLng = lngFloat - lngDegrees;
        const maxLng = lngFloat + lngDegrees;

        // Get hospitals within the bounding box
        const nearbyHospitals = await db.query.hospitals.findMany({
          where: and(
            sql`(${hospitals.location}->>'lat')::float >= ${minLat}`,
            sql`(${hospitals.location}->>'lat')::float <= ${maxLat}`,
            sql`(${hospitals.location}->>'lng')::float >= ${minLng}`,
            sql`(${hospitals.location}->>'lng')::float <= ${maxLng}`,
            hospitalId && hospitalId !== "all"
              ? eq(hospitals.id, parseInt(hospitalId as string))
              : undefined
          )
        });

        console.log('Found hospitals in bounding box:', nearbyHospitals.length);

        const hospitalsInRange = nearbyHospitals
          .map(hospital => ({
            ...hospital,
            distance: calculateDistance(
              latFloat,
              lngFloat,
              hospital.location.lat,
              hospital.location.lng
            )
          }))
          .filter(hospital => hospital.distance <= searchRadius);

        const hospitalIds = hospitalsInRange.map(h => h.id);

        if (hospitalIds.length === 0) {
          return res.json([]);
        }

        // Get jobs from hospitals in range
        const availableJobs = await db.query.jobListings.findMany({
          where: and(
            eq(jobListings.status, 'open'),
            inArray(jobListings.hospitalId, hospitalIds)
          ),
          with: {
            hospital: true,
            applications: {
              with: {
                user: {
                  columns: {
                    id: true,
                    fullName: true,
                    email: true
                  }
                }
              }
            }
          },
          orderBy: [desc(jobListings.postedAt)]
        });

        // Add distance to each job's hospital
        const jobsWithDistances = availableJobs.map(job => {
          const hospital = hospitalsInRange.find(h => h.id === job.hospitalId);
          return {
            ...job,
            hospital: {
              ...job.hospital,
              distance: hospital?.distance
            }
          };
        });

        // Sort by hospital distance, then by posted date
        const sortedJobs = jobsWithDistances.sort((a, b) => {
          const distA = a.hospital?.distance ?? Infinity;
          const distB = b.hospital?.distance ?? Infinity;
          if (distA === distB) {
            return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
          }
          return distA - distB;
        });

        return res.json(sortedJobs);
      }

      // Default: return all open jobs if no search parameters
      console.log('Fetching all open jobs without location filter');
      const allJobs = await db.query.jobListings.findMany({
        where: eq(jobListings.status, 'open'),
        with: {
          hospital: true,
          applications: {
            with: {
              user: {
                columns: {
                  id: true,
                  fullName: true,
                  email: true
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

  // Document deletion endpoint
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

      // First verify the document belongs to the user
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

      console.log('Deleting document:', {
        documentId,
        credentialId,
        blobPath: document.blobPath
      });

      // Delete from Azure storage first
      if (document.blobPath) {
        const deleteResult = await deleteDocument(document.blobPath);
        if (!deleteResult.deleted && deleteResult.error) {
          console.log('Azure storage deletion warning:', deleteResult.error);
          // Continue with database deletion even if Azure deletion fails
        }
      }

      // Then delete from database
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

      // First verify the credential belongs to the user
      const credential = await db.query.credentials.findFirst({
        where: and(
          eq(credentials.id, credentialId),
          eq(credentials.userId, req.user!.id)
        ),
      });

      if (!credential) {
        return res.status(404).json({ error: "Credential not found or unauthorized" });
      }

      // Generate a unique ID for the document
      const documentGuid = uuidv4();

      // Upload file to Azure Blob Storage with structured path
      const uploadResult = await uploadDocument({
        buffer: req.file.buffer,
        originalname: req.file.originalname,
        mimetype: req.file.mimetype
      }, {
        userId: req.user!.id,
        credentialId: credentialId,
        documentId: documentGuid
      });

      console.log('Document uploaded to Azure:', uploadResult);

      // Create document record with Azure storage details
      const [document] = await db.insert(credentialDocuments)
        .values({
          guid: documentGuid,
          credentialId,
          documentType: req.body.documentType || 'other',
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          fileUrl: uploadResult.blobUrl,
          blobContainer: uploadResult.blobContainer,
          blobPath: uploadResult.blobPath,
          uploadedBy: req.user!.id,
          verificationStatus: 'pending',
          metadata: {
            originalFileName: req.file.originalname,
            uploadDate: new Date().toISOString(),
          },
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();

      console.log('Document record created:', {
        id: document.id,
        credentialId,
        fileName: req.file.originalname,
        size: req.file.size,
        blobUrl: uploadResult.blobUrl
      });

      // After creating the document record, initiate processing
      await submitDocumentForProcessing(
        document.id,
        req.file.buffer,
        req.file.originalname
      );

      res.status(201).json({
        document,
        processingStatus: "initiated",
      });
    } catch (error) {
      console.error('Error uploading document:', error);
      res.status(500).json({
        error: "Failed to upload document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Initiate document processing
  app.post("/api/credentials/:credentialId/documents/:documentId/process", async (req, res) => {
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

      // Submit document for processing
      await submitDocumentForProcessing(documentId, document.blobPath);

      res.json({ message: "Document processing initiated" });
    } catch (error) {
      console.error('Error initiating document processing:', error);
      res.status(500).json({
        error: "Failed to initiate document processing",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Check document processing status
  app.get("/api/credentials/:credentialId/documents/:documentId/status", async (req, res) => {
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

      const status = await getDocumentProcessingStatus(documentId);
      res.json(status);
    } catch (error) {
      console.error('Error checking document processing status:', error);
      res.status(500).json({
        error: "Failed to check document processing status",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add credential categories endpoint
  app.get("/api/credential-categories", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const categories = await db.query.credentialCategories.findMany({
        orderBy: [credentialCategories.displayOrder, credentialCategories.name],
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

  // Add credentials endpoint
  app.get("/api/credentials", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userId = req.user!.id;

      const userCredentials = await db.query.credentials.findMany({
        where: eq(credentials.userId, userId),
        with: {
          category: true,
          documents: true
        },
        orderBy: [desc(credentials.updatedAt)]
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

  // Add new credential endpoint
  app.post("/api/credentials", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userId = req.user!.id;
      const {
        categoryId,
        title,
        description,
        issuingAuthority,
        issueDate,
        expirationDate,
        identifier,
      } = req.body;

      const [credential] = await db.insert(credentials)
        .values({
          userId,
          categoryId,
          title,
          description,
          issuingAuthority,
          issueDate: issueDate ? new Date(issueDate) : null,
          expirationDate: expirationDate ? new Date(expirationDate) : null,
          identifier,
          status: 'pending',
          createdAt: new Date(),
          updatedAt: new Date(),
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


  // Update profile endpoint
  app.put("/api/user/profile", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userId = req.user!.id;
      const {
        email,
        fullName,
        professionId,
        specialtyIds,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultLocation,
        defaultRadius,
        preferredShiftType,
      } = req.body;

      console.log('Profile update request:', req.body);
      console.log('Formatted specialty IDs:', specialtyIds);

      // Handle all database operations in a transaction
      try {
        await db.transaction(async (tx) => {
          // 1. Verify specialties belong to the selected profession
          if (specialtyIds && Array.isArray(specialtyIds) && specialtyIds.length > 0) {
            const validProfessionSpecialties = await tx
              .select({ specialtyId: professionSpecialties.specialtyId })
              .from(professionSpecialties)
              .where(and(
                eq(professionSpecialties.professionId, professionId),
                inArray(
                  professionSpecialties.specialtyId,
                  specialtyIds.map(id => Number(id))
                )
              ));

            const validSpecialtyIds = validProfessionSpecialties.map(ps => ps.specialtyId);

            if (validSpecialtyIds.length !== specialtyIds.length) {
              throw new Error('Some specialties do not belong to the selected profession');
            }
          }

          // 2. Delete existing specialties first
          await tx.delete(userSpecialties)
            .where(eq(userSpecialties.userId, userId));

          // 3. Update user profile including profession
          await tx.update(users)
            .set({
              email,
              fullName,
              professionId,
              yearsOfExperience,
              certifications,
              defaultLocationName,
              defaultLocation,
              defaultRadius,
              preferredShiftType,
              updatedAt: new Date(),
            })
            .where(eq(users.id, userId));

          // 4. Insert new specialties if there are any
          if (specialtyIds && Array.isArray(specialtyIds) && specialtyIds.length > 0) {
            const valuesToInsert = specialtyIds.map(id => ({
              userId,
              specialtyId: Number(id),
              createdAt: new Date(),
              updatedAt: new Date()
            }));

            await tx.insert(userSpecialties).values(valuesToInsert);
          }
        });

        // Get updated user data with newly inserted specialties
        const updatedUser = await db.query.users.findFirst({
          where: eq(users.id, userId),
          with: {
            specialties: {
              with: {
                specialty: true
              }
            }
          }
        });

        if (!updatedUser) {
          return res.status(500).json({ error: "Failed to fetch updated user data" });
        }

        console.log('Profile updated successfully:', updatedUser);

        res.json({
          ...updatedUser,
          specialtyIds: updatedUser.specialties.map(us => us.specialty.id),
          specialties: updatedUser.specialties.map(us => us.specialty.name)
        });

      } catch (error) {
        console.error('Transaction error:', error);
        return res.status(500).json({
          error: "Failed to update profile",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({
        error: "Failed to update profile",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add endpoint to get specialty IDs from names
  app.post("/api/specialties/ids", async (req, res) => {
    try {
      const { names } = req.body;
      if (!Array.isArray(names)) {
        return res.status(400).json({ error: "Names must be an array" });
      }

      // Use the imported specialties table
      const foundSpecialties = await db.query.specialties.findMany({
        where: inArray(specialties.name, names)
      });

      res.json({
        specialtyIds: foundSpecialties.map(s => s.id)
      });
    } catch (error) {
      console.error("Error fetching specialty IDs:", error);
      res.status(500).json({
        error: "Failed to fetch specialty IDs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add new endpoint to get available cities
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

  // Get jobs with location-based filtering (original remains, adding new endpoint below)
  app.get("/api/jobs", async (req, res) => {
    try {
      const { lat, lng, radius = 50, hospitalId } = req.query;

      // If only hospitalId is provided, get jobs from that hospital
      if (hospitalId && hospitalId !== "all") {
        const hospitalJobs = await db.query.jobs.findMany({
          where: and(
            eq(jobs.status, 'open'),
            eq(jobs.hospitalId, parseInt(hospitalId as string))
          ),
          with: {
            hospital: true,
            applications: true
          },
          orderBy: [desc(jobs.postedAt)]
        });

        return res.json(hospitalJobs);
      }

      // If coordinates are provided, search by distance
      if (lat && lng) {
        const latFloat = parseFloat(lat as string);
        const lngFloat = parseFloat(lng as string);
        const searchRadius = parseFloat(radius as string) || 50;

        console.log('Searching jobs with coordinates:', { lat: latFloat, lng: lngFloat, searchRadius });

        // Calculate bounding box
        const latDegrees = searchRadius / 69;
        const lngDegrees = searchRadius / (69 * Math.cos(latFloat * Math.PI / 180));

        const minLat = latFloat - latDegrees;
        const maxLat = latFloat + latDegrees;
        const minLng = lngFloat - lngDegrees;
        const maxLng = lngFloat + lngDegrees;

        // Get hospitals within the bounding box
        const nearbyHospitals = await db.query.hospitals.findMany({
          where: and(
            sql`(${hospitals.location}->>'lat')::float >= ${minLat}`,
            sql`(${hospitals.location}->>'lat')::float <= ${maxLat}`,
            sql`(${hospitals.location}->>'lng')::float >= ${minLng}`,
            sql`(${hospitals.location}->>'lng')::float <= ${maxLng}`,
            hospitalId && hospitalId !== "all"
              ? eq(hospitals.id, parseInt(hospitalId as string))
              : undefined
          )
        });

        console.log('Found hospitals in bounding box:', nearbyHospitals.length);

        // Calculate exact distances and filter hospitals within exact radius
        const hospitalsInRange = nearbyHospitals
          .map(hospital => ({
            ...hospital,
            distance: calculateDistance(
              latFloat,
              lngFloat,
              hospital.location.lat,
              hospital.location.lng
            )
          }))
          .filter(hospital => hospital.distance <= searchRadius);

        const hospitalIds = hospitalsInRange.map(h => h.id);
        console.log('Hospitals within exact radius:', hospitalIds.length);

        if (hospitalIds.length === 0) {
          return res.json([]);
        }

        // Get jobs from hospitals in range
        const availableJobs = await db.query.jobs.findMany({
          where: and(
            eq(jobs.status, 'open'),
            inArray(jobs.hospitalId, hospitalIds)
          ),
          with: {
            hospital: true
          },
          orderBy: [desc(jobs.postedAt)]
        });

        // Add distance to each job's hospital
        const jobsWithDistances = availableJobs.map(job => {
          const hospital = hospitalsInRange.find(h => h.id === job.hospitalId);
          return {
            ...job,
            hospital: {
              ...job.hospital,
              distance: hospital?.distance
            }
          };
        });

        // Sort by hospital distance, then by posted date
        const sortedJobs = jobsWithDistances.sort((a, b) => {
          const distA = a.hospital?.distance ?? Infinity;
          const distB = b.hospital?.distance ?? Infinity;
          if (distA === distB) {
            return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
          }
          return distA - distB;
        });

        console.log('Total jobs found:', sortedJobs.length);        return res.json(sortedJobs);
      }

      // Default: return all open jobs if no search parameters
      console.log('Fetching all open jobs without location filter');
      const allJobs = await db.query.jobs.findMany({
        where: eq(jobs.status, 'open'),
        with: {
          hospital: true,
          applications: true
        },
        orderBy: [desc(jobs.postedAt)]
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
      const [newJob] = await db.insert(jobs)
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
      const job = await db.query.jobs.findFirst({
        where: eq(jobs.id, jobId),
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

  // Add new job listings endpoints
  app.get("/api/job_listings", async (req, res) => {
    try {
      const jobListingsData = await db.query.jobListings.findMany();
      res.json(jobListingsData);
    } catch (error) {
      console.error('Error fetching job listings:', error);
      res.status(500).json({
        error: "Failed to fetch job listings",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });


  app.post("/api/job_listings", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      const { title, description, salary, duration, specialty, requirements } = req.body;

      // Create the job listing
      const [newJobListing] = await db.insert(jobListings)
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

      res.json(newJobListing);
    } catch (error) {
      console.error('Error creating job listing:', error);
      res.status(500).json({
        error: "Failed to create job listing",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Document deletion endpoint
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

      // First verify the document belongs to the user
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

      console.log('Deleting document:', {
        documentId,
        credentialId,
        blobPath: document.blobPath
      });

      // Delete from Azure storage first
      if (document.blobPath) {
        const deleteResult = await deleteDocument(document.blobPath);
        if (!deleteResult.deleted && deleteResult.error) {
          console.log('Azure storage deletion warning:', deleteResult.error);
          // Continue with database deletion even if Azure deletion fails
        }
      }

      // Then delete from database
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

      // First verify the credential belongs to the user
      const credential = await db.query.credentials.findFirst({
        where: and(
          eq(credentials.id, credentialId),
          eq(credentials.userId, req.user!.id)
        ),
      });

      if (!credential) {
        return res.status(404).json({ error: "Credential not found or unauthorized" });
      }

      // Generate a unique ID for the document
      const documentGuid = uuidv4();

      // Upload file to Azure Blob Storage with structured path
      const uploadResult = await uploadDocument({
        buffer: req.file.buffer,
        originalname: req.file.originalname,
        mimetype: req.file.mimetype
      }, {
        userId: req.user!.id,
        credentialId: credentialId,
        documentId: documentGuid
      });

      console.log('Document uploaded to Azure:', uploadResult);

      // Create document record with Azure storage details
      const [document] = await db.insert(credentialDocuments)
        .values({
          guid: documentGuid,
          credentialId,
          documentType: req.body.documentType || 'other',
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          fileUrl: uploadResult.blobUrl,
          blobContainer: uploadResult.blobContainer,
          blobPath: uploadResult.blobPath,
          uploadedBy: req.user!.id,
          verificationStatus: 'pending',
          metadata: {
            originalFileName: req.file.originalname,
            uploadDate: new Date().toISOString(),
          },
          createdAt: new Date(),
          updatedAt: new Date()
        })
        .returning();

      console.log('Document record created:', {
        id: document.id,
        credentialId,
        fileName: req.file.originalname,
        size: req.file.size,
        blobUrl: uploadResult.blobUrl
      });

      // After creating the document record, initiate processing
      await submitDocumentForProcessing(
        document.id,
        req.file.buffer,
        req.file.originalname
      );

      res.status(201).json({
        document,
        processingStatus: "initiated",
      });
    } catch (error) {
      console.error('Error uploading document:', error);
      res.status(500).json({
        error: "Failed to upload document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Initiate document processing
  app.post("/api/credentials/:credentialId/documents/:documentId/process", async (req, res) => {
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

      // Submit document for processing
      await submitDocumentForProcessing(documentId, document.blobPath);

      res.json({ message: "Document processing initiated" });
    } catch (error) {
      console.error('Error initiating document processing:', error);
      res.status(500).json({
        error: "Failed to initiate document processing",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Check document processing status
  app.get("/api/credentials/:credentialId/documents/:documentId/status", async (req, res) => {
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

      const status = await getDocumentProcessingStatus(documentId);
      res.json(status);
    } catch (error) {
      console.error('Error checking document processing status:', error);
      res.status(500).json({
        error: "Failed to check document processing status",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add credential categories endpoint
  app.get("/api/credential-categories", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const categories = await db.query.credentialCategories.findMany({
        orderBy: [credentialCategories.displayOrder, credentialCategories.name],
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

  // Add credentials endpoint
  app.get("/api/credentials", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userId = req.user!.id;

      const userCredentials = await db.query.credentials.findMany({
        where: eq(credentials.userId, userId),
        with: {
          category: true,
          documents: true
        },
        orderBy: [desc(credentials.updatedAt)]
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

  // Add new credential endpoint
  app.post("/api/credentials", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userId = req.user!.id;
      const {
        categoryId,
        title,
        description,
        issuingAuthority,
        issueDate,
        expirationDate,
        identifier,
      } = req.body;

      const [credential] = await db.insert(credentials)
        .values({
          userId,
          categoryId,
          title,
          description,
          issuingAuthority,
          issueDate: issueDate ? new Date(issueDate) : null,
          expirationDate: expirationDate ? new Date(expirationDate) : null,
          identifier,
          status: 'pending',
          createdAt: new Date(),
          updatedAt: new Date(),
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


  // Update profile endpoint
  app.put("/api/user/profile", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userId = req.user!.id;
      const {
        email,
        fullName,
        professionId,
        specialtyIds,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultLocation,
        defaultRadius,
        preferredShiftType,
      } = req.body;

      console.log('Profile update request:', req.body);
      console.log('Formatted specialty IDs:', specialtyIds);

      // Handle all database operations in a transaction
      try {
        await db.transaction(async (tx) => {
          // 1. Verify specialties belong to the selected profession
          if (specialtyIds && Array.isArray(specialtyIds) && specialtyIds.length > 0) {
            const validProfessionSpecialties = await tx
              .select({ specialtyId: professionSpecialties.specialtyId })
              .from(professionSpecialties)
              .where(and(
                eq(professionSpecialties.professionId, professionId),
                inArray(
                  professionSpecialties.specialtyId,
                  specialtyIds.map(id => Number(id))
                )
              ));

            const validSpecialtyIds = validProfessionSpecialties.map(ps => ps.specialtyId);

            if (validSpecialtyIds.length !== specialtyIds.length) {
              throw new Error('Some specialties do not belong to the selected profession');
            }
          }

          // 2. Delete existing specialties first
          await tx.delete(userSpecialties)
            .where(eq(userSpecialties.userId, userId));

          // 3. Update user profile including profession
          await tx.update(users)
            .set({
              email,
              fullName,
              professionId,
              yearsOfExperience,
              certifications,
              defaultLocationName,
              defaultLocation,
              defaultRadius,
              preferredShiftType,
              updatedAt: new Date(),
            })
            .where(eq(users.id, userId));

          // 4. Insert new specialties if there are any
          if (specialtyIds && Array.isArray(specialtyIds) && specialtyIds.length > 0) {
            const valuesToInsert = specialtyIds.map(id => ({
              userId,
              specialtyId: Number(id),
              createdAt: new Date(),
              updatedAt: new Date()
            }));

            await tx.insert(userSpecialties).values(valuesToInsert);
          }
        });

        // Get updated user data with newly inserted specialties
        const updatedUser = await db.query.users.findFirst({
          where: eq(users.id, userId),
          with: {
            specialties: {
              with: {
                specialty: true
              }
            }
          }
        });

        if (!updatedUser) {
          return res.status(500).json({ error: "Failed to fetch updated user data" });
        }

        console.log('Profile updated successfully:', updatedUser);

        res.json({
          ...updatedUser,
          specialtyIds: updatedUser.specialties.map(us => us.specialty.id),
          specialties: updatedUser.specialties.map(us => us.specialty.name)
        });

      } catch (error) {
        console.error('Transaction error:', error);
        return res.status(500).json({
          error: "Failed to update profile",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({
        error: "Failed to update profile",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add endpoint to get specialty IDs from names
  app.post("/api/specialties/ids", async (req, res) => {
    try {
      const { names } = req.body;
      if (!Array.isArray(names)) {
        return res.status(400).json({ error: "Names must be an array" });
      }

      // Use the imported specialties table
      const foundSpecialties = await db.query.specialties.findMany({
        where: inArray(specialties.name, names)
      });

      res.json({
        specialtyIds: foundSpecialties.map(s => s.id)
      });
    } catch (error) {
      console.error("Error fetching specialty IDs:", error);
      res.status(500).json({
        error: "Failed to fetch specialty IDs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add new endpoint to get available cities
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

  // Get jobs with location-based filtering (original remains, adding new endpoint below)
  app.get("/api/jobs", async (req, res) => {
    try {
      const { lat, lng, radius = 50, hospitalId } = req.query;

      // If only hospitalId is provided, get jobs from that hospital
      if (hospitalId && hospitalId !== "all") {
        const hospitalJobs = await db.query.jobs.findMany({
          where: and(
            eq(jobs.status, 'open'),
            eq(jobs.hospitalId, parseInt(hospitalId as string))
          ),
          with: {
            hospital: true,
            applications: true
          },
          orderBy: [desc(jobs.postedAt)]
        });

        return res.json(hospitalJobs);
      }

      // If coordinates are provided, search by distance
      if (lat && lng) {
        const latFloat = parseFloat(lat as string);
        const lngFloat = parseFloat(lng as string);
        const searchRadius = parseFloat(radius as string) || 50;

        console.log('Searching jobs with coordinates:', { lat: latFloat, lng: lngFloat, searchRadius });

        // Calculate bounding box
        const latDegrees = searchRadius / 69;
        const lngDegrees = searchRadius / (69 * Math.cos(latFloat * Math.PI / 180));

        const minLat = latFloat - latDegrees;
        const maxLat = latFloat + latDegrees;
        const minLng = lngFloat - lngDegrees;
        const maxLng = lngFloat + lngDegrees;

        // Get hospitals within the bounding box
        const nearbyHospitals = await db.query.hospitals.findMany({
          where: and(
            sql`(${hospitals.location}->>'lat')::float >= ${minLat}`,
            sql`(${hospitals.location}->>'lat')::float <= ${maxLat}`,
            sql`(${hospitals.location}->>'lng')::float >= ${minLng}`,
            sql`(${hospitals.location}->>'lng')::float <= ${maxLng}`,
            hospitalId && hospitalId !== "all"
              ? eq(hospitals.id, parseInt(hospitalId as string))
              : undefined
          )
        });

        console.log('Found hospitals in bounding box:', nearbyHospitals.length);

        // Calculate exact distances and filter hospitals within exact radius
        const hospitalsInRange = nearbyHospitals
          .map(hospital => ({
            ...hospital,
            distance: calculateDistance(
              latFloat,
              lngFloat,
              hospital.location.lat,
              hospital.location.lng
            )
          }))
          .filter(hospital => hospital.distance <= searchRadius);

        const hospitalIds = hospitalsInRange.map(h => h.id);
        console.log('Hospitals within exact radius:', hospitalIds.length);

        if (hospitalIds.length === 0) {
          return res.json([]);
        }

        // Get jobs from hospitals in range
        const availableJobs = await db.query.jobs.findMany({
          where: and(
            eq(jobs.status, 'open'),
            inArray(jobs.hospitalId, hospitalIds)
          ),
          with: {
            hospital: true
          },
          orderBy: [desc(jobs.postedAt)]
        });

        // Add distance to each job's hospital
        const jobsWithDistances = availableJobs.map(job => {
          const hospital = hospitalsInRange.find(h => h.id === job.hospitalId);
          return {
            ...job,
            hospital: {
              ...job.hospital,
              distance: hospital?.distance
            }
          };
        });

        // Sort by hospital distance, then by posted date
        const sortedJobs = jobsWithDistances.sort((a, b) => {
          const distA = a.hospital?.distance ?? Infinity;
          const distB = b.hospital?.distance ?? Infinity;
          if (distA === distB) {
            return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
          }
          return distA - distB;
        });

        console.log('Total jobs found:', sortedJobs.length);
        return res.json(sortedJobs);
      }

      // Default: return all open jobs if no search parameters
      console.log('Fetching all open jobs without location filter');
      const allJobs = await db.query.jobs.findMany({
        where: eq(jobs.status, 'open'),
        with: {
          hospital: true,
          applications: true
        },
        orderBy: [desc(jobs.postedAt)]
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
      const [newJob] = await db.insert(jobs)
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
      const job = await db.query.jobs.findFirst({
        where: eq(jobs.id, jobId),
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

  // Add test jobs endpoint with proper typing
  app.post("/api/test/add-jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user?.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to add jobs" });
      }

      // Get all existing hospitals
      const existingHospitals = await db.query.hospitals.findMany();
      if (existingHospitals.length === 0) {
        return res.status(400).json({ error: "No hospitals found in database" });
      }

      const jobTemplates = [
        {
          title: "ICU Nurse",
          specialty: "Critical Care",
          requirements: "Minimum 2 years ICU experience, BLS and ACLS certification required",
          salary: "95000",
          duration: "13 weeks",
          description: "Join our ICU team to provide critical care to patients",
          shiftType: "day"
        },
        {
          title: "ER Nurse",
          specialty: "Emergency",
          requirements: "3+ years ER experience, trauma certification preferred",
          salary: "90000",
          duration: "8 weeks",
          description: "Support our emergency department in providing urgent care",
          shiftType: "night"
        },
        {
          title: "PICU Nurse",
          specialty: "Pediatrics",
          requirements: "5+ years PICU experience, PALS certification",
          salary: "98000",
          duration: "26 weeks",
          description: "Provide expert care to pediatric patients in our PICU",
          shiftType: "rotating"
        }
      ];

      // Create multiple jobs for each hospital
      const newJobs = [];
      for (const hospital of existingHospitals) {
        for (const template of jobTemplates) {
          const [job] = await db.insert(jobs)
            .values({
              ...template,
              hospitalId: hospital.id,
              postedBy: req.user.id,
              status: 'open',
              postedAt: new Date(),
              updatedAt: new Date()
            })
            .returning();

          newJobs.push({ ...job, hospital: hospital });
        }
      }

      res.status(201).json({
        message: `Created ${newJobs.length} jobs across ${existingHospitals.length} hospitals`,
        jobs: newJobs
      });
    } catch (error) {
      console.error('Error creating test jobs:', error);
      res.status(500).json({
        error: "Failed to create test jobs",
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

      const userId = req.user!.id;

      // Query applications with related job and hospital data
      const applications = await db.query.jobApplications.findMany({
        where: eq(jobApplications.userId, userId),
        with: {
          job: {
            with: {
              hospital: true
            }
          }
        },
        orderBy: [desc(jobApplications.updatedAt)]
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

  // Add withdrawal endpoint for applications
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