import type { Express } from "express";
import { createServer, type Server } from "http";
import { db } from "@db";
import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import { setupAuth } from "./auth";
import bcrypt from 'bcrypt';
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
  documentTypeEnum,
  cities
} from "@db/schema";
import { eq, sql, ne, and, desc } from "drizzle-orm";
import { uploadDocument, generateSasUrl } from "./services/azure-storage";

// Helper function to check if Azure storage is enabled
function isAzureStorageEnabled() {
  return !!process.env.AZURE_STORAGE_CONNECTION_STRING;
}

// Calculate distance between two points using Haversine formula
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

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

export function registerRoutes(app: Express): Server {
  // Ensure uploads directory exists
  const uploadsDir = path.join(process.cwd(), 'uploads', 'credentials');
  fs.mkdir(uploadsDir, { recursive: true }).catch(console.error);

  // Serve static files from uploads directory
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
      }

      // Create document record
      const [document] = await db.insert(credentialDocuments)
        .values({
          credentialId,
          documentType: (req.body.documentType as typeof documentTypeEnum.enumValues[number]) || 'other',
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          fileUrl: fileUrl,
          blobContainer: azureStorageInfo?.blobContainer || '',
          blobPath: storagePath,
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

      res.status(201).json(document);
    } catch (error) {
      console.error('Error uploading document:', error);
      res.status(500).json({
        error: "Failed to upload document",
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
        specialties,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultRadius,
        preferredShiftType,
      } = req.body;

      // Find the selected city location from database
      const selectedCity = await db.query.cities.findFirst({
        where: eq(cities.name, defaultLocationName)
      });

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
          defaultLocation: selectedCity?.location,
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

  // Update job search to use database cities
  app.get("/api/jobs-geo", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);
      const radius = parseFloat(req.query.radius as string);

      if (isNaN(lat) || isNaN(lng) || isNaN(radius)) {
        return res.status(400).json({
          error: "Invalid parameters",
          details: { lat, lng, radius },
        });
      }

      // Get all jobs with their hospital information
      const jobsWithLocation = await db.query.jobs.findMany({
        where: eq(jobs.status, 'open'),
        with: {
          hospital: true
        }
      });

      // Filter jobs based on hospital location and radius
      const filteredJobs = jobsWithLocation.filter(job => {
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
      console.error('Error in jobs-geo:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  setupAuth(app);
  const httpServer = createServer(app);
  return httpServer;
}