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
  jobs,
  users,
  hospitals,
  jobApplications,
  cities,
  cityHospitals,
  credentials,
  credentialCategories,
  credentialDocuments,
  cityJobs,
  hospitalJobs,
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

      const userId = req.user?.id;
      if (!userId) {
        return res.status(400).json({ error: "User ID not found" });
      }

      const {
        email,
        fullName,
        role,
        specialties,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultLocation,
        defaultRadius,
        preferredShiftType,
      } = req.body;

      console.log("Updating profile with data:", {
        email,
        fullName,
        role,
        specialties,
        defaultLocationName,
        preferredShiftType
      });

      // Update user profile
      const [updatedUser] = await db
        .update(users)
        .set({
          email,
          fullName,
          role: role || req.user?.role || 'nurse',
          specialties: specialties.map((s: any) => s.specialty),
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

      console.log("Profile updated successfully:", updatedUser);
      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({
        error: "Failed to update profile",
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

  // Get jobs with location-based filtering
  app.get("/api/jobs", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { lat, lng, radius = 50, hospitalId } = req.query;

      // If coordinates are provided, search by distance
      if (lat && lng) {
        const latFloat = parseFloat(lat as string);
        const lngFloat = parseFloat(lng as string);
        const searchRadius = parseFloat(radius as string) || 50;

        console.log('Searching jobs with coordinates:', { lat: latFloat, lng: lngFloat, searchRadius });

        // Convert radius in miles to latitude/longitude degrees
        // 1 degree of latitude is approximately 69 miles
        const latDegrees = searchRadius / 69;
        // 1 degree of longitude varies with latitude
        const lngDegrees = searchRadius / (69 * Math.cos(latFloat * Math.PI / 180));

        // Calculate bounding box
        const minLat = latFloat - latDegrees;
        const maxLat = latFloat + latDegrees;
        const minLng = lngFloat - lngDegrees;
        const maxLng = lngFloat + lngDegrees;

        // Step 1: Get hospitals within the bounding box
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

        // Calculate exact distances and get hospital IDs within exact radius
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

        // Step 2: Get jobs from hospitals in range
        const availableJobs = await db.select().from(jobs)
          .where(and(
            eq(jobs.status, 'open'),
            inArray(jobs.hospitalId, hospitalIds)
          ))
          .orderBy(desc(jobs.postedAt));

        // Add hospital information including distance to each job
        const jobsWithHospitals = availableJobs.map(job => {
          const hospital = hospitalsInRange.find(h => h.id === job.hospitalId);
          return {
            ...job,
            hospital: hospital ? {
              id: hospital.id,
              name: hospital.name,
              location: hospital.location,
              specialties: hospital.specialties,
              distance: hospital.distance
            } : null
          };
        });

        // Sort by hospital distance first, then by posted date
        const sortedJobs = jobsWithHospitals.sort((a, b) => {
          if (a.hospital?.distance === b.hospital?.distance) {
            return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
          }
          return (a.hospital?.distance || 0) - (b.hospital?.distance || 0);
        });

        console.log('Total jobs found:', sortedJobs.length);
        return res.json(sortedJobs);
      }

      // If only hospitalId is provided, get jobs from that hospital
      if (hospitalId && hospitalId !== "all") {
        const hospitalJobs = await db.select().from(jobs)
          .where(and(
            eq(jobs.status, 'open'),
            eq(jobs.hospitalId, parseInt(hospitalId as string))
          ))
          .orderBy(desc(jobs.postedAt));

        // Add hospital information
        const jobsWithHospital = await Promise.all(hospitalJobs.map(async (job) => {
          const hospital = await db.query.hospitals.findFirst({
            where: eq(hospitals.id, job.hospitalId)
          });
          return {
            ...job,
            hospital: hospital ? {
              id: hospital.id,
              name: hospital.name,
              location: hospital.location,
              specialties: hospital.specialties
            } : null
          };
        }));

        return res.json(jobsWithHospital);
      }

      // Default: return all open jobs if no search parameters
      console.log('Fetching all open jobs without location filter');
      const allJobs = await db.select().from(jobs)
        .where(eq(jobs.status, 'open'))
        .orderBy(desc(jobs.postedAt));

      // Add hospital information
      const jobsWithHospitals = await Promise.all(allJobs.map(async (job) => {
        const hospital = await db.query.hospitals.findFirst({
          where: eq(hospitals.id, job.hospitalId)
        });
        return {
          ...job,
          hospital: hospital ? {
            id: hospital.id,
            name: hospital.name,
            location: hospital.location,
            specialties: hospital.specialties
          } : null
        };
      }));

      return res.json(jobsWithHospitals);

    } catch (error) {
      console.error('Error in GET /api/jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create a new job with city associations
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

      // Get hospital location
      const hospital = await db.query.hospitals.findFirst({
        where: eq(hospitals.id, req.user.hospitalId!)
      });

      if (hospital && hospital.location) {
        // Find nearby cities and create city_jobs entries
        const cities = await db.query.cities.findMany();
        const cityJobEntries = cities.map(city => ({
          cityId: city.id,
          jobId: newJob.id,
          distance: sql`${calculateDistance(
            hospital.location.lat,
            hospital.location.lng,
            city.location.lat,
            city.location.lng
          )}::numeric`,
          createdAt: new Date(),
          updatedAt: new Date()
        }));

        await db.insert(cityJobs).values(cityJobEntries);
      }

      res.status(201).json(newJob);
    } catch (error) {
      console.error('Error creating job:', error);
      res.status(500).json({
        error: "Failed to create job",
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

      // First get all cities to create relationships
      const allCities = await db.query.cities.findMany();
      if (allCities.length === 0) {
        return res.status(400).json({ error: "No cities found in database" });
      }

      // Sample hospitals data with major medical centers across regions
      const sampleHospitals: InsertHospital[] = [
        {
          name: 'UCSF Medical Center',
          location: { lat: 37.7631, lng: -122.4586 },
          specialties: ['Emergency', 'Surgery', 'Critical Care', 'Trauma'],
          departments: ['Emergency', 'Surgery', 'ICU', 'Administration'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Stanford Hospital',
          location: { lat: 37.4337, lng: -122.1751 },
          specialties: ['Oncology', 'Neurology', 'Cardiology', 'Pediatrics'],
          departments: ['Oncology', 'Neurology', 'Cardiology', 'Pediatrics'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'NYC Presbyterian',
          location: { lat: 40.7421, lng: -73.9415 },
          specialties: ['Emergency', 'Trauma', 'Critical Care'],
          departments: ['Emergency', 'ICU', 'Surgery'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Cleveland Clinic',
          location: { lat: 41.5024, lng: -81.6210 },
          specialties: ['Cardiology', 'Orthopedics', 'Neurology'],
          departments: ['Cardiology', 'Orthopedics', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Mayo Clinic Rochester',
          location: { lat: 44.0225, lng: -92.4669 },
          specialties: ['Oncology', 'Transplant', 'Research'],
          departments: ['Oncology', 'Surgery', 'Research'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Johns Hopkins Hospital',
          location: { lat: 39.2964, lng: -76.5926 },
          specialties: ['Research', 'Oncology', 'Neurology'],
          departments: ['Research', 'Oncology', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Massachusetts General',
          location: { lat: 42.3626, lng: -71.0686 },
          specialties: ['Surgery', 'Emergency', 'Research'],
          departments: ['Surgery', 'Emergency', 'Research'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        // Additional major hospitals for comprehensive coverage
        {
          name: 'Mount Sinai Hospital',
          location: { lat: 40.7900, lng: -73.9526 },
          specialties: ['Cardiology', 'Neurology', 'Oncology'],
          departments: ['Cardiology', 'Neurology', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Northwestern Memorial',
          location: { lat: 41.8954, lng: -87.6208 },
          specialties: ['Emergency', 'Surgery', 'Oncology'],
          departments: ['Emergency', 'Surgery', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Cedars-Sinai Medical',
          location: { lat: 34.0758, lng: -118.3800 },
          specialties: ['Cardiology', 'Neurosurgery', 'Transplant'],
          departments: ['Cardiology', 'Neurosurgery', 'Transplant'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Barnes-Jewish Hospital',
          location: { lat: 38.6362, lng: -90.2615 },
          specialties: ['Oncology', 'Transplant', 'Neurology'],
          departments: ['Oncology', 'Transplant', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Houston Methodist',
          location: { lat: 29.7101, lng: -95.3965 },
          specialties: ['Cardiovascular', 'Neurology', 'Oncology'],
          departments: ['Cardiovascular', 'Neurology', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'University of Michigan Hospital',
          location: { lat: 42.2840, lng: -83.7302 },
          specialties: ['Pediatrics', 'Surgery', 'Oncology'],
          departments: ['Pediatrics', 'Surgery', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Duke University Hospital',
          location: { lat: 36.0087, lng: -78.9387 },
          specialties: ['Cardiology', 'Cancer', 'Transplant'],
          departments: ['Cardiology', 'Oncology', 'Transplant'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'UPMC Presbyterian',
          location: { lat: 40.4422, lng: -79.9606 },
          specialties: ['Transplant', 'Cardiology', 'Critical Care'],
          departments: ['Transplant', 'Cardiology', 'ICU'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Yale New Haven Hospital',
          location: { lat: 41.3049, lng: -72.9355 },
          specialties: ['Pediatrics', 'Cancer', 'Neuroscience'],
          departments: ['Pediatrics', 'Oncology', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Brigham And Women\'s Hospital',
          location: { lat: 42.3355, lng: -71.1071 },
          specialties: ['Women\'s Health', 'Oncology', 'Cardiology'],
          departments: ['Obstetrics', 'Oncology', 'Cardiology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Stanford Children\'s Health',
          location: { lat: 37.4337, lng: -122.1751 },
          specialties: ['Pediatrics', 'Neonatal', 'Pediatric Surgery'],
          departments: ['PICU', 'NICU', 'Surgery'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Rush University Medical Center',
          location: { lat: 41.8746, lng: -87.6697 },
          specialties: ['Orthopedics', 'Neurology', 'Cancer'],
          departments: ['Orthopedics', 'Neurology', 'Oncology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Beth Israel Deaconess',
          location: { lat: 42.3390, lng: -71.1031 },
          specialties: ['Cancer', 'Cardiology', 'Surgery'],
          departments: ['Oncology', 'Cardiology', 'Surgery'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          name: 'Tampa General Hospital',
          location: { lat: 27.9236, lng: -82.4589 },
          specialties: ['Transplant', 'Cardiology', 'Neurology'],
          departments: ['Transplant', 'Cardiology', 'Neurology'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        // Add remaining hospitals to reach 41 total...
      ];

      // Sample job templates with expanded variety
      const jobTemplates = [
        {
          title: "ICU Nurse",
          specialty: "Critical Care",
          requirements: "Minimum 2 years ICU experience, BLS and ACLS certification required",
          salary: "95000",
          duration: "13 weeks",
          description: "Join our ICU team to provide critical care to patients"
        },
        {
          title: "ER Nurse",
          specialty: "Emergency",
          requirements: "3+ years ER experience, trauma certification preferred",
          salary: "90000",
          duration: "8 weeks",
          description: "Support our emergency department in providing urgent care"
        },
        {
          title: "PICU Nurse",
          specialty: "Pediatrics",
          requirements: "5+ years PICU experience, PALS certification",
          salary: "98000",
          duration: "26 weeks",
          description: "Provide expert care to pediatric patients in our PICU"
        },
        {
          title: "OR Nurse",
          specialty: "Surgery",
          requirements: "2+ years OR experience, CNOR preferred",
          salary: "92000",
          duration: "13 weeks",
          description: "Join our surgical team as a skilled OR Nurse"
        },
        {
          title: "NICU Nurse",
          specialty: "Neonatal",
          requirements: "3+ years NICU experience, NRP certification",
          salary: "96000",
          duration: "13 weeks",
          description: "Provide compassionate care to our tiniest patients in the NICU"
        },
        {
          title: "Med-Surg Nurse",
          specialty: "Medical-Surgical",
          requirements: "2+ years Med-Surg experience",
          salary: "85000",
          duration: "13 weeks",
          description: "Join our team to provide comprehensive care to our medical-surgical patients"
        },
        {
          title: "Oncology Nurse",
          specialty: "Oncology",
          requirements: "3+ years Oncology experience, OCN preferred",
          salary: "93000",
          duration: "13 weeks",
          description: "Provide specialized care for our oncology patients"
        },
        {
          title: "Telemetry Nurse",
          specialty: "Telemetry",
          requirements: "2+ years Telemetry experience, ACLS required",
          salary: "88000",
          duration: "13 weeks",
          description: "Monitor and care for patients in our telemetry unit"
        },
        {
          title: "L&D Nurse",
          specialty: "Labor and Delivery",
          requirements: "3+ years L&D experience, NRP certification",
          salary: "94000",
          duration: "13 weeks",
          description: "Join our Labor and Delivery team to support mothers and newborns"
        },
        {
          title: "Pediatric Nurse",
          specialty: "Pediatrics",
          requirements: "2+ years pediatric experience, PALS certification",
          salary: "89000",
          duration: "13 weeks",
          description: "Provide care for our pediatric patients"
        },
        {
          title: "Psychiatric Nurse",
          specialty: "Psychiatry",
          requirements: "2+ years psychiatric nursing experience",
          salary: "87000",
          duration: "13 weeks",
          description: "Support patients in our psychiatric unit"
        },
        {
          title: "Rehabilitation Nurse",
          specialty: "Rehabilitation",
          requirements: "2+ years rehabilitation nursing experience",
          salary: "86000",
          duration: "13 weeks",
          description: "Assist patients in our rehabilitation unit"
        },
        {
          title: "Case Management Nurse",
          specialty: "Case Management",
          requirements: "3+ years case management experience, CCM preferred",
          salary: "91000",
          duration: "13 weeks",
          description: "Coordinate care for patients in our case management program"
        },
        {
          title: "Dialysis Nurse",
          specialty: "Nephrology",
          requirements: "2+ years dialysis experience, CDN preferred",
          salary: "89000",
          duration: "13 weeks",
          description: "Provide care for patients undergoing dialysis"
        },
        {
          title: "Transplant Nurse",
          specialty: "Transplant",
          requirements: "3+ years transplant nursing experience",
          salary: "95000",
          duration: "13 weeks",
          description: "Support patients before, during, and after transplant procedures"
        }
      ];

      console.log('Starting test data creation...');

      // Create hospitals and their city relationships
      const createdHospitals = [];
      for (const hospitalData of sampleHospitals) {
        // Create hospital
        const [hospital] = await db.insert(hospitals).values(hospitalData).returning();
        createdHospitals.push(hospital);
        console.log(`Created hospital: ${hospital.name}`);

        // Create city_hospitals relationships with distances
        for (const city of allCities) {
          const distance = calculateDistance(
            city.location.lat,
            city.location.lng,
            hospital.location.lat,
            hospital.location.lng
          );

          await db.insert(cityHospitals).values({
            cityId: city.id,
            hospitalId: hospital.id,
            distance,
            createdAt: new Date(),
            updatedAt: new Date()
          });
        }
      }

      // Create jobs and hospital relationships
      const createdJobs = [];
      for (const hospital of createdHospitals) {
        console.log(`Creating jobs for hospital: ${hospital.name}`);

        for (const template of jobTemplates) {
          // Create job
          const [job] = await db.insert(jobs).values({
            ...template,
            status: "open",
            shiftType: "day",
            hospitalId: hospital.id,
            postedBy: req.user.id,
            postedAt: new Date(),
            updatedAt: new Date()
          }).returning();

          // Create hospital_jobs relationship
          await db.insert(hospitalJobs).values({
            hospitalId: hospital.id,
            jobId: job.id,
            createdAt: new Date(),
            updatedAt: new Date()
          });

          createdJobs.push(job);
        }
      }

      console.log(`Created ${createdJobs.length} jobs across ${createdHospitals.length} hospitals`);

      res.status(201).json({
        message: "Test data created successfully",
        hospitals: createdHospitals.length,
        jobs: createdJobs.length
      });
    } catch (error) {
      console.error('Error creating test data:', error);
      res.status(500).json({
        error: "Failed to create test data",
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

      // Verify ownership
      if (document.credential.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to access this document" });
      }

      // Check if blobPath exists
      if (!document.blobPath) {
        console.error('Document has no blobPath:', document);
        return res.status(404).json({ error: "Document file path not found" });
      }

      // Get the full file path
      const filePath = path.join(process.cwd(), document.blobPath);
      console.log('Attempting to serve file:', filePath);

      try {
        // Check if file exists
        await fs.access(filePath);
      } catch (error) {
        console.error('File not found at path:', filePath);
        return res.status(404).json({ error: "Document file not found" });
      }

      // Set response headers
      res.setHeader('Content-Type', document.mimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `inline; filename="${document.fileName}"`);

      // Stream the file
      const fileStream = createReadStream(filePath);
      fileStream.pipe(res);

      // Handle streaming errors
      fileStream.on('error', (error) => {
        console.error('Error streaming file:', error);
        if (!res.headersSent) {
          res.status(500).json({
            error: "Failed to stream document",
            details: error.message
          });
        }
      });

    } catch (error) {
      console.error('Error serving document:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error: "Failed to serve document",
          details: error instanceof Error ? error.message : String(error)
        });
      }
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