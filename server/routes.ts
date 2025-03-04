import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import express from "express";
import { db } from "@db";
import multer from "multer";
import { sql } from "drizzle-orm";
import {
  jobListings,
  users,
  hospitals,
  jobApplications,
  professions,
  specialties,
  userSpecialties,
  cities,
  userApplications,
  shiftTypes,
  userShiftTypes,
  credentialCategories,
  credentialDocuments,
  hospitalRatings
} from "@db/schema";
import { eq, and, ne, desc, inArray, or, isNull } from "drizzle-orm";
import { uploadDocument, generateSasUrl } from "./services/azure-storage";
import { processDocument } from "./services/documentProcessing";
import path from "path";
import { BlobServiceClient, StorageSharedKeyCredential } from "@azure/storage-blob";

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

  // Middleware to ensure user is authenticated
  const requireAuth = (req: any, res: any, next: any) => {
    if (req.isAuthenticated()) {
      return next();
    }
    res.status(401).json({ error: "Not authenticated" });
  };

  // Get credential categories (new endpoint)
  app.get("/api/credential-categories", requireAuth, async (req, res) => {
    try {
      const categories = await db
        .select()
        .from(credentialCategories)
        .orderBy(credentialCategories.displayOrder);

      res.json(categories);
    } catch (error) {
      console.error('Error fetching credential categories:', error);
      res.status(500).json({
        error: "Failed to fetch credential categories",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get user's documents
  app.get("/api/documents", requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      const documents = await db
        .select({
          id: credentialDocuments.id,
          credential_id: credentialDocuments.credential_id,
          document_type: credentialDocuments.document_type,
          file_name: credentialDocuments.file_name,
          file_url: credentialDocuments.file_url,
          mime_type: credentialDocuments.mime_type,
          file_size: credentialDocuments.file_size,
          verification_status: credentialDocuments.verification_status,
          created_at: credentialDocuments.created_at,
          updated_at: credentialDocuments.updated_at,
        })
        .from(credentialDocuments)
        .where(eq(credentialDocuments.uploaded_by, userId))
        .orderBy(desc(credentialDocuments.created_at));

      res.json(documents);
    } catch (error) {
      console.error('Error fetching documents:', error);
      res.status(500).json({
        error: "Failed to fetch documents",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Document upload endpoint
  app.post("/api/documents/upload", requireAuth, upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      const documentTypeId = parseInt(req.body.documentTypeId);
      if (isNaN(documentTypeId)) {
        return res.status(400).json({ error: "Invalid document type ID" });
      }

      // Extract document type from form data
      const documentType = req.body.documentType;

      // Get latest version number for this document type
      const [latestDoc] = await db
        .select({ version: credentialDocuments.version })
        .from(credentialDocuments)
        .where(
          and(
            eq(credentialDocuments.uploaded_by, userId),
            eq(credentialDocuments.document_type, documentType)
          )
        )
        .orderBy(desc(credentialDocuments.version))
        .limit(1);

      const newVersion = (latestDoc?.version || 0) + 1;

      console.log('Processing document upload:', {
        userId,
        documentTypeId,
        documentType,
        filename: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        version: newVersion
      });

      // Create document record first
      const [document] = await db.insert(credentialDocuments)
        .values({
          credential_id: documentTypeId,
          document_type: documentType,
          file_name: req.file.originalname,
          file_url: '',  // Initially empty, updated after blob storage
          mime_type: req.file.mimetype,
          file_size: req.file.size,
          uploaded_by: userId,
          verification_status: 'pending',
          version: newVersion,
          metadata: {
            processingStatus: 'uploading'
          },
          created_at: new Date(),
          updated_at: new Date()
        })
        .returning();

      // Upload to blob storage with proper document type structure
      const uploadResult = await uploadDocument(
        {
          buffer: req.file.buffer,
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
        },
        {
          userId,
          documentType: {
            code: documentType
          },
          documentId: document.id.toString(),
          version: newVersion
        }
      );

      // Update document with storage info
      await db.update(credentialDocuments)
        .set({
          file_url: uploadResult.file_url,
          storage_path: uploadResult.blobPath,
          blob_path: uploadResult.blobPath,
          blob_container: uploadResult.blobContainer,
          metadata: {
            processingStatus: 'processing',
            uploadInfo: uploadResult
          },
          updated_at: new Date()
        })
        .where(eq(credentialDocuments.id, document.id));

      // Process document with Form Recognizer
      await processDocument(document.id, req.file.buffer, req.file.originalname, documentType);

      res.json({
        success: true,
        documentId: document.id,
        blobPath: uploadResult.blobPath,
        version: newVersion,
        uploadResult
      });

    } catch (error) {
      console.error('Error processing document upload:', error);
      res.status(500).json({
        error: "Failed to process document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document content endpoint
  app.get("/api/documents/:documentId/content", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Access the extracted data from metadata
      const metadata = document.metadata as any;
      const extractedData = metadata?.extractedData;

      if (!extractedData) {
        return res.status(404).json({ error: "No processed content available for this document" });
      }

      // Return the raw extracted data without transformation
      res.json({
        metadata: metadata,
        extractedData: extractedData,
        processingStatus: metadata?.processingStatus,
      });

    } catch (error) {
      console.error('Error retrieving document content:', error);
      res.status(500).json({
        error: "Failed to retrieve document content",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document URL endpoint
  app.get("/api/documents/:documentId/url", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Use the stored blob path from the document
      const blobPath = document.storage_path || document.blob_path;
      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      try {
        // Generate SAS URL using the blob path
        const sasUrl = await generateSasUrl(blobPath, { permissions: 'read', expiresInMinutes: 60 });
        console.log('Generated SAS URL for document');

        // Return the SAS URL and MIME type
        res.json({
          url: sasUrl,
          mimeType: document.mime_type,
          originalPath: blobPath
        });

      } catch (error) {
        console.error('Error generating SAS URL:', error);
        res.status(500).json({
          error: "Failed to get document URL",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error('Error in document URL endpoint:', error);
      res.status(500).json({
        error: "Failed to process document request",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add this endpoint around line 998 before the getJobs endpoint
  app.get("/api/hospitals/:id/reviews", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      // Direct SQL query to fetch reviews
      const reviews = await db.execute(sql`
        SELECT 
          id,
          rating,
          comment,
          provider_role as "providerRole",
          is_verified as "isVerified",
          created_at as "createdAt"
        FROM hospital_reviews
        WHERE hospital_id = ${hospitalId}
        ORDER BY created_at DESC
      `);

      res.json(reviews);
    } catch (error) {
      console.error('Error fetching hospital reviews:', error);
      res.status(500).json({
        error: "Failed to fetch hospital reviews",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document content endpoint
  app.get("/api/documents/:documentId/content", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Access the extracted data from metadata
      const metadata = document.metadata as any;
      const extractedData = metadata?.extractedData;

      if (!extractedData) {
        return res.status(404).json({ error: "No processed content available for this document" });
      }

      // Return the raw extracted data without transformation
      res.json({
        metadata: metadata,
        extractedData: extractedData,
        processingStatus: metadata?.processingStatus,
      });

    } catch (error) {
      console.error('Error retrieving document content:', error);
      res.status(500).json({
        error: "Failed to retrieve document content",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document URL endpoint
  app.get("/api/documents/:documentId/url", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Use the stored blob path from the document
      const blobPath = document.storage_path || document.blob_path;
      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      try {
        // Generate SAS URL using the blob path
        const sasUrl = await generateSasUrl(blobPath, { permissions: 'read', expiresInMinutes: 60 });
        console.log('Generated SAS URL for document');

        // Return the SAS URL and MIME type
        res.json({
          url: sasUrl,
          mimeType: document.mime_type,
          originalPath: blobPath
        });

      } catch (error) {
        console.error('Error generating SAS URL:', error);
        res.status(500).json({
          error: "Failed to get document URL",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error('Error in document URL endpoint:', error);
      res.status(500).json({
        error: "Failed to process document request",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add this endpoint around line 998 before the getJobs endpoint
  app.get("/api/hospitals/:id/reviews", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      // Direct SQL query to fetch reviews
      const reviews = await db.execute(sql`
        SELECT 
          id,
          rating,
          comment,
          provider_role as "providerRole",
          is_verified as "isVerified",
          created_at as "createdAt"
        FROM hospital_reviews
        WHERE hospital_id = ${hospitalId}
        ORDER BY created_at DESC
      `);

      res.json(reviews);
    } catch (error) {
      console.error('Error fetching hospital reviews:', error);
      res.status(500).json({
        error: "Failed to fetch hospital reviews",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });


  // Add this endpoint around line 998 before the getJobs endpoint
  app.get("/api/hospitals/:id/reviews", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      // Direct SQL query to fetch reviews
      const reviews = await db.execute(sql`
        SELECT 
          id,
          rating,
          comment,
          provider_role as "providerRole",
          is_verified as "isVerified",
          created_at as "createdAt"
        FROM hospital_reviews
        WHERE hospital_id = ${hospitalId}
        ORDER BY created_at DESC
      `);

      res.json(reviews);
    } catch (error) {
      console.error('Error fetching hospital reviews:', error);
      res.status(500).json({
        error: "Failed to fetch hospital reviews",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document content endpoint
  app.get("/api/documents/:documentId/content", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Access the extracted data from metadata
      const metadata = document.metadata as any;
      const extractedData = metadata?.extractedData;

      if (!extractedData) {
        return res.status(404).json({ error: "No processed content available for this document" });
      }

      // Return the raw extracted data without transformation
      res.json({
        metadata: metadata,
        extractedData: extractedData,
        processingStatus: metadata?.processingStatus,
      });

    } catch (error) {
      console.error('Error retrieving document content:', error);
      res.status(500).json({
        error: "Failed to retrieve document content",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document URL endpoint
  app.get("/api/documents/:documentId/url", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Use the stored blob path from the document
      const blobPath = document.storage_path || document.blob_path;
      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      try {
        // Generate SAS URL using the blob path
        const sasUrl = await generateSasUrl(blobPath, { permissions: 'read', expiresInMinutes: 60 });
        console.log('Generated SAS URL for document');

        // Return the SAS URL and MIME type
        res.json({
          url: sasUrl,
          mimeType: document.mime_type,
          originalPath: blobPath
        });

      } catch (error) {
        console.error('Error generating SAS URL:', error);
        res.status(500).json({
          error: "Failed to get document URL",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error('Error in document URL endpoint:', error);
      res.status(500).json({
        error: "Failed to process document request",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add this endpoint around line 998 before the getJobs endpoint
  app.get("/api/hospitals/:id/reviews", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      // Direct SQL query to fetch reviews
      const reviews = await db.execute(sql`
        SELECT 
          id,
          rating,
          comment,
          provider_role as "providerRole",
          is_verified as "isVerified",
          created_at as "createdAt"
        FROM hospital_reviews
        WHERE hospital_id = ${hospitalId}
        ORDER BY created_at DESC
      `);

      res.json(reviews);
    } catch (error) {
      console.error('Error fetching hospital reviews:', error);
      res.status(500).json({
        error: "Failed to fetch hospital reviews",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add this endpoint around line 998 before the getJobs endpoint
  app.get("/api/hospitals/:id/reviews", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      // Direct SQL query to fetch reviews
      const reviews = await db.execute(sql`
        SELECT 
          id,
          rating,
          comment,
          provider_role as "providerRole",
          is_verified as "isVerified",
          created_at as "createdAt"
        FROM hospital_reviews
        WHERE hospital_id = ${hospitalId}
        ORDER BY created_at DESC
      `);

      res.json(reviews);
    } catch (error) {
      console.error('Error fetching hospital reviews:', error);
      res.status(500).json({
        error: "Failed to fetch hospital reviews",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document content endpoint
  app.get("/api/documents/:documentId/content", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Access the extracted data from metadata
      const metadata = document.metadata as any;
      const extractedData = metadata?.extractedData;

      if (!extractedData) {
        return res.status(404).json({ error: "No processed content available for this document" });
      }

      // Return the raw extracted data without transformation
      res.json({
        metadata: metadata,
        extractedData: extractedData,
        processingStatus: metadata?.processingStatus,
      });

    } catch (error) {
      console.error('Error retrieving document content:', error);
      res.status(500).json({
        error: "Failed to retrieve document content",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document URL endpoint
  app.get("/api/documents/:documentId/url", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Use the stored blob path from the document
      const blobPath = document.storage_path || document.blob_path;
      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      try {
        // Generate SAS URL using the blob path
        const sasUrl = await generateSasUrl(blobPath, { permissions: 'read', expiresInMinutes: 60 });
        console.log('Generated SAS URL for document');

        // Return the SAS URL and MIME type
        res.json({
          url: sasUrl,
          mimeType: document.mime_type,
          originalPath: blobPath
        });

      } catch (error) {
        console.error('Error generating SAS URL:', error);
        res.status(500).json({
          error: "Failed to get document URL",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error('Error in document URL endpoint:', error);
      res.status(500).json({
        error: "Failed to process document request",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add this endpoint around line 998 before the getJobs endpoint
  app.get("/api/hospitals/:id/reviews", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      // Direct SQL query to fetch reviews
      const reviews = await db.execute(sql`
        SELECT 
          id,
          rating,
          comment,
          provider_role as "providerRole",
          is_verified as "isVerified",
          created_at as "createdAt"
        FROM hospital_reviews
        WHERE hospital_id = ${hospitalId}
        ORDER BY created_at DESC
      `);

      res.json(reviews);
    } catch (error) {
      console.error('Error fetching hospital reviews:', error);
      res.status(500).json({
        error: "Failed to fetch hospital reviews",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document content endpoint
  app.get("/api/documents/:documentId/content", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Access the extracted data from metadata
      const metadata = document.metadata as any;
      const extractedData = metadata?.extractedData;

      if (!extractedData) {
        return res.status(404).json({ error: "No processed content available for this document" });
      }

      // Return the raw extracted data without transformation
      res.json({
        metadata: metadata,
        extractedData: extractedData,
        processingStatus: metadata?.processingStatus,
      });

    } catch (error) {
      console.error('Error retrieving document content:', error);
      res.status(500).json({
        error: "Failed to retrieve document content",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get document URL endpoint
  app.get("/api/documents/:documentId/url", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Use the stored blob path from the document
      const blobPath = document.storage_path || document.blob_path;
      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      try {
        // Generate SAS URL using the blob path
        const sasUrl = await generateSasUrl(blobPath, { permissions: 'read', expiresInMinutes: 60 });
        console.log('Generated SAS URL for document');

        // Return the SAS URL and MIME type
        res.json({
          url: sasUrl,
          mimeType: document.mime_type,
          originalPath: blobPath
        });

      } catch (error) {
        console.error('Error generating SAS URL:', error);
        res.status(500).json({
          error: "Failed to get document URL",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error('Error in document URL endpoint:', error);
      res.status(500).json({
        error: "Failed to process document request",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add this endpoint around line 998 before the getJobs endpoint
  app.get("/api/hospitals/:id/reviews", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      // Direct SQL query to fetch reviews
      const reviews = await db.execute(sql`
        SELECT 
          id,
          rating,
          comment,
          provider_role as "providerRole",
          is_verified as "isVerified",
          created_at as "createdAt"
        FROM hospital_reviews
        WHERE hospital_id = ${hospitalId}
        ORDER BY created_at DESC
      `);

      res.json(reviews);
    } catch (error) {
      console.error('Error fetching hospital reviews:', error);
      res.status(500).json({
        error: "Failed to fetch hospital reviews",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update the jobs endpoint to properly include rating information
  app.get("/api/jobs", async (req, res) => {
    try {
      const { lat, lng, radius = 50, specialty, shiftTypeId, hospitalId } = req.query;
      console.log("DEBUG: Received job search parameters:", {
        lat,
        lng,
        radius,
        specialty,
        shiftTypeId,
        hospitalId
      });

      let whereConditions = [eq(jobListings.status, 'open')];

      // Add hospital filter if provided
      if (hospitalId) {
        const hospitalIdNum = parseInt(hospitalId as string);
        if (!isNaN(hospitalIdNum)) {
          whereConditions.push(eq(jobListings.hospital_id, hospitalIdNum));
        }
      }

      // Add specialty filter if provided
      if (specialty) {
        whereConditions.push(eq(jobListings.specialty, specialty as string));
      }

      // Add shift type filter if provided
      if (shiftTypeId) {
        const shiftTypeIdNum = parseInt(shiftTypeId as string);
        if (!isNaN(shiftTypeIdNum)) {
          whereConditions.push(eq(jobListings.shift_type_id, shiftTypeIdNum));
        }
      }

      const baseQuery = db
        .select({
          id: jobListings.id,
          title: jobListings.title,
          description: jobListings.description,
          salary: jobListings.salary,
          duration: jobListings.duration,
          requirements: jobListings.requirements,
          specialty: jobListings.specialty,
          status: jobListings.status,
          hospitalId: jobListings.hospital_id,
          shiftTypeId: jobListings.shift_type_id,
          postedAt: jobListings.posted_at,
          hospital: {
            id: hospitals.id,
            name: hospitals.name,
            location: hospitals.location,
            rating: {
              average: sql<number>`CAST(COALESCE(${hospitalRatings.averageRating}, 0) AS DECIMAL(10,2))`,
              total: sql<number>`CAST(COALESCE(${hospitalRatings.totalReviews}, 0) AS INTEGER)`
            }
          },
          shiftType: {
            id: shiftTypes.id,
            name: shiftTypes.name,
            code: shiftTypes.code,
            description: shiftTypes.description
          }
        })
        .from(jobListings)
        .innerJoin(hospitals, eq(jobListings.hospital_id, hospitals.id))
        .leftJoin(shiftTypes, eq(jobListings.shift_type_id, shiftTypes.id))
        .leftJoin(hospitalRatings, eq(hospitals.id, hospitalRatings.hospitalId))
        .where(and(...whereConditions));

      // Add location filter if coordinates provided
      if (lat && lng) {
        const radiusInMeters = parseFloat(radius as string) * 1609.34; // Convert miles to meters
        const locationFilter = sql`ST_DWithin(
          ST_SetSRID(ST_MakePoint((${hospitals.location}->>'lng')::float, (${hospitals.location}->>'lat')::float), 4326)::geography,
          ST_SetSRID(ST_MakePoint(${parseFloat(lng as string)}, ${parseFloat(lat as string)}), 4326)::geography,
          ${radiusInMeters}
        )`;

        const jobs = await baseQuery.where(locationFilter);
        console.log(`DEBUG: Found ${jobs.length} jobs matching criteria with location filter`);

        if (jobs.length > 0) {
          console.log('Sample job with rating:', {
            id: jobs[0].id,
            hospitalId: jobs[0].hospitalId,
            hospitalName: jobs[0].hospital.name,
            rating: jobs[0].hospital.rating
          });
        }

        return res.json(jobs);
      }

      // If no location filter, just execute the base query
      const jobs = await baseQuery;
      console.log(`DEBUG: Found ${jobs.length} jobs`);

      if (jobs.length > 0) {
        console.log('Sample job with rating:', {
          id: jobs[0].id,
          hospitalId: jobs[0].hospitalId,
          hospitalName: jobs[0].hospital.name,
          rating: jobs[0].hospital.rating
        });
      }

      return res.json(jobs);

    } catch (error) {
      console.error('Error fetching jobs:', error);
      res.status(500).json({
        error: "Failed to fetch jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create new job
  app.post("/api/jobs", requireAuth, async (req, res) => {
    try{
      if (!req.user?.role || req.user.role !== 'hospital_recruiter') {
        return res.status(403).json({ error: "Not authorized to manage jobs" });
      }

      const { title, description, salary, duration, requirements, specialty_id, shiftTypeId } = req.body;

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
          shift_type_id: shiftTypeId,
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

  // Add test jobs endpoint
  app.post("/api/test/add-jobs", requireAuth, async (req, res) => {
    try {
      // Check if user is a recruiter
      if (req.user?.role !== 'recruiter') {
        return res.status(403).json({ error: "Only recruiters can create test jobs" });
      }

      const jobs = [
        {
          title: "ICU Nurse",
          description: "Looking for an experienced ICU nurse",
          salary: 2500,
          duration: "13 weeks",
          requirements: "3+ years ICU experience",
          specialty: "Critical Care",
          shift_type_id: 1,
          hospital_id: 1,
          status: "open",
          posted_at: new Date()
        },
        {
          title: "ER Nurse",
          description: "Emergency Room nurse needed",
          salary: 2800,
          duration: "8 weeks",
          requirements: "2+ years ER experience",
          specialty: "Emergency",
          shift_type_id: 2,
          hospital_id: 2,
          status: "open",
          posted_at: new Date()
        }
      ];

      // Insert test jobs
      const result = await db.insert(jobListings).values(jobs).returning();

      res.json({ 
        message: "Test jobs created successfully",
        jobsCreated: result.length,
        jobs: result
      });

    } catch (error) {
      console.error('Error creating test jobs:', error);
      res.status(500).json({
        error: "Failed to create test jobs",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get current applications
  app.get("/api/applications/current", requireAuth, async (req, res) => {
    try {
      if (!req.user?.id) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const applications = await db
        .select({
          application: {
            id: jobApplications.id,
            appliedAt: jobApplications.applied_at,
            updatedAt: jobApplications.updated_at
          },
          userApplication: {
            id: jobApplications.id, // Same as application id since we don't have separate user applications
            status: jobApplications.status // Use status directly from job_applications
          },
          job: {
            id: jobListings.id,
            title: jobListings.title,
            description: jobListings.description,
            salary: jobListings.salary,
            duration: jobListings.duration,
            requirements: jobListings.requirements,
            status: jobListings.status,
            specialty: jobListings.specialty,
            postedAt: jobListings.posted_at
          },
          hospital: {
            id: hospitals.id,
            name: hospitals.name,
            location: hospitals.location,
            specialties: hospitals.specialties
          }
        })
        .from(jobApplications)
        .innerJoin(jobListings, eq(jobListings.id, jobApplications.job_listing_id))
        .innerJoin(hospitals, eq(hospitals.id, jobListings.hospital_id))
        .where(eq(jobApplications.applicant_id, req.user.id))
        .orderBy(desc(jobApplications.applied_at));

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
  app.post("/api/jobs/:jobId/apply", requireAuth, async (req, res) => {
    try {
      const job_listing_id = parseInt(req.params.jobId);
      if (!req.user?.id) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      await db.insert(jobApplications)
        .values({
          job_listing_id: job_listing_id,
          applicant_id: req.user.id,
          status: 'pending',
          applied_at: new Date(),
          updated_at: new Date()
        });

      res.json({ success: true });
    } catch (error) {
      console.error("Error applying for job:", error);
      res.status(500).json({ error: "Failed to apply" });
    }
  });

  // Withdraw application
  app.post("/api/applications/:applicationId/withdraw", requireAuth, async (req, res) => {
    try {
      const applicationId = parseInt(req.params.applicationId);
      if (isNaN(applicationId)) {
        return res.status(400).json({ error: "Invalid application ID" });
      }

      // Find the application and ensure it belongs to the user
      const [application] = await db
        .select({
          id: jobApplications.id,
          userApplicationId: jobApplications.userApplicationId,
        })
        .from(jobApplications)
        .innerJoin(userApplications, eq(jobApplications.userApplicationId, userApplications.id))
        .where(and(
          eq(jobApplications.id, applicationId),
          eq(userApplications.userId, req.user?.id!)
        ))
        .limit(1);

      if (!application) {
        return res.status(404).json({ error: "Application not found" });
      }

      // Update the application status to withdrawn
      await db
        .update(userApplications)
        .set({
          status: 'withdrawn',
          updatedAt: new Date()
        })
        .where(eq(userApplications.id, application.userApplicationId));

      res.json({
        success: true,
        message: "Application withdrawn successfully"
      });

    } catch (error) {
      console.error('Error withdrawing application:', error);
      res.status(500).json({
        error: "Failed to withdraw application",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}