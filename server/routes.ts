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
  hospitalRatings,
  hospitalReviews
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

  // Add this endpoint after the existing document-related endpoints
  app.get("/api/documents/thumbnail/:thumbnailPath(*)", requireAuth, async (req, res) => {
    try {
      const { thumbnailPath } = req.params;
      if (!thumbnailPath) {
        return res.status(400).json({ error: "Thumbnail path is required" });
      }

      try {
        // Generate SAS URL for the thumbnail
        const sasUrl = await generateSasUrl(thumbnailPath, {
          permissions: 'read',
          expiresInMinutes: 60
        });

        // Redirect to the SAS URL
        res.redirect(sasUrl);

      } catch (error) {
        console.error('Error generating thumbnail SAS URL:', error);
        res.status(500).json({
          error: "Failed to get thumbnail URL",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error('Error in thumbnail endpoint:', error);
      res.status(500).json({
        error: "Failed to process thumbnail request",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get latest driver's license document
  app.get("/api/documents/latest-license", requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      console.log('Fetching latest license document for user:', userId);

      const [document] = await db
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
          storage_path: credentialDocuments.storage_path,
          blob_path: credentialDocuments.blob_path
        })
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.uploaded_by, userId),
          eq(credentialDocuments.document_type, 'driver_lic')
        ))
        .orderBy(desc(credentialDocuments.created_at))
        .limit(1);

      if (!document) {
        console.log('No driver\'s license document found for user:', userId);
        return res.status(404).json({ error: "No driver's license document found" });
      }

      const blobPath = document.storage_path || document.blob_path;
      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      console.log('Using blob path:', blobPath);

      try {
        const sasUrl = await generateSasUrl(blobPath, {
          permissions: 'read',
          expiresInMinutes: 60
        });
        console.log('Generated SAS URL for document');

        res.json({
          url: sasUrl,
          mimeType: document.mime_type
        });

      } catch (error) {
        console.error('Error generating SAS URL:', error);
        res.status(500).json({
          error: "Failed to get document URL",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error('Error fetching latest license:', error);
      res.status(500).json({
        error: "Failed to fetch latest license",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update the PDF first page endpoint
  app.get("/api/pdf/first-page", async (req, res) => {
    try {
      const pdfcoApiKey = process.env.PDFCO_API_KEY;
      if (!pdfcoApiKey) {
        throw new Error("PDF.co API key not configured");
      }

      // Generate SAS URL for the specific PDF file
      const blobPath = "3/cv_2025-02-02/186_Resume - Elizabeth Glynn.pdf";
      const sasUrl = await generateSasUrl(blobPath, {
        permissions: 'read',
        expiresInMinutes: 60
      });

      console.log('Generated SAS URL for PDF conversion:', sasUrl);

      // Call PDF.co API with the SAS URL
      const convertUrl = `https://api.pdf.co/v1/pdf/convert/to/png`;
      const convertResponse = await fetch(convertUrl, {
        method: 'POST',
        headers: {
          'x-api-key': pdfcoApiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          url: sasUrl,
          pages: "1",
          async: false
        })
      });

      const convertResult = await convertResponse.json();
      console.log('PDF.co conversion result:', convertResult);

      if (convertResult.error) {
        throw new Error(convertResult.message);
      }

      // Return the full conversion result
      res.json(convertResult);

    } catch (error) {
      console.error('PDF.co API error:', error);
      res.status(500).json({ error: String(error) });
    }
  });

  // Get latest CV document
  app.get("/api/documents/cv", requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      console.log('Fetching latest CV document for user:', userId);

      const [document] = await db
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
          storage_path: credentialDocuments.storage_path,
          blob_path: credentialDocuments.blob_path
        })
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.uploaded_by, userId),
          eq(credentialDocuments.document_type, 'cv')
        ))
        .orderBy(desc(credentialDocuments.created_at))
        .limit(1);

      if (!document) {
        console.log('No CV document found for user:', userId);
        return res.status(404).json({ error: "No CV document found" });
      }

      const blobPath = document.storage_path || document.blob_path;

      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      console.log('Using blob paths:', { pdf: blobPath });

      try {
        // Generate SAS URL for PDF
        const pdfUrl = await generateSasUrl(blobPath, {
          permissions: 'read',
          expiresInMinutes: 60
        });

        console.log('Generated SAS URL for CV document');

        res.json({
          url: pdfUrl,
          mimeType: document.mime_type
        });

      } catch (error) {
        console.error('Error generating SAS URLs:', error);
        res.status(500).json({
          error: "Failed to get document URLs",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error('Error fetching latest CV:', error);
      res.status(500).json({
        error: "Failed to fetch latest CV",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get all cities
  app.get("/api/cities", async (req, res) => {
    try {
      const citiesList = await db
        .select({
          id: cities.id,
          name: cities.name,
          location: cities.location,
        })
        .from(cities)
        .orderBy(cities.name);

      return res.json(citiesList);
    } catch (error) {
      console.error('Error fetching cities:', error);
      res.status(500).json({
        error: "Failed to fetch cities",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add professions endpoint after the cities endpoint
  app.get("/api/professions", async (req, res) => {
    try {
      const professionsList = await db
        .select({
          id: professions.id,
          name: professions.name,
        })
        .from(professions)
        .orderBy(professions.name);

      return res.json(professionsList);
    } catch (error) {
      console.error('Error fetching professions:', error);
      res.status(500).json({
        error: "Failed to fetch professions",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Protected route example
  app.get("/api/user", requireAuth, async (req, res) => {
    try {
      const [user] = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          role: users.role,
          hospitalId: users.hospitalId
        })
        .from(users)
        .where(eq(users.id, req.user.id))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json(user);
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({
        error: "Failed to fetch user",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Shift Types Routes
  app.get("/api/shift-types", requireAuth, async (req, res) => {
    try {
      const { userPreferred } = req.query;

      // If userPreferred=true, only return user's preferred shift types
      if (userPreferred === 'true' && req.user?.id) {
        const userShiftTypesList = await db
          .select({
            id: shiftTypes.id,
            name: shiftTypes.name,
            code: shiftTypes.code,
            description: shiftTypes.description,
            isActive: shiftTypes.isActive,
            displayOrder: shiftTypes.displayOrder,
            isPrimary: userShiftTypes.isPrimary
          })
          .from(userShiftTypes)
          .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
          .where(eq(userShiftTypes.userId, req.user.id))
          .orderBy(shiftTypes.displayOrder);

        console.log('Fetched user shift types:', userShiftTypesList);
        return res.json(userShiftTypesList);
      }

      // Otherwise return all shift types
      const shiftTypesList = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          description: shiftTypes.description,
          isActive: shiftTypes.isActive,
          displayOrder: shiftTypes.displayOrder
        })
        .from(shiftTypes)
        .orderBy(shiftTypes.displayOrder);

      console.log('Fetched all shift types:', shiftTypesList);
      res.json(shiftTypesList);
    } catch (error) {
      console.error('Error fetching shift types:', error);
      res.status(500).json({
        error: "Failed to fetch shift types",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add new endpoint to manage user shift types
  app.post("/api/user/shift-types", requireAuth, async (req, res) => {
    try {
      const { shiftTypeIds } = req.body;

      // Begin transaction
      await db.transaction(async (tx) => {
        // Remove existing shift types for user
        await tx.delete(userShiftTypes)
          .where(eq(userShiftTypes.userId, req.user.id));

        // Add new shift types
        if (shiftTypeIds && shiftTypeIds.length > 0) {
          await tx.insert(userShiftTypes)
            .values(
              shiftTypeIds.map((shiftTypeId: number, index: number) => ({
                userId: req.user.id,
                shiftTypeId,
                isPrimary: index === 0 // First one is primary
              }))
            );
        }
      });

      // Fetch updated shift types
      const updatedShiftTypes = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          isPrimary: userShiftTypes.isPrimary,
        })
        .from(userShiftTypes)
        .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
        .where(eq(userShiftTypes.userId, req.user.id))
        .orderBy(userShiftTypes.isPrimary);

      res.json(updatedShiftTypes);

    } catch (error) {
      console.error('Error updating user shift types:', error);
      res.status(500).json({
        error: "Failed to update user shift types",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get user profile
  app.get("/api/user/profile", requireAuth, async (req, res) => {
    try {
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
          preferredShiftTypeId: users.preferredShiftTypeId,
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

      //Get User Shift Types
      const userShiftTypesList = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          isPrimary: userShiftTypes.isPrimary,
        })
        .from(userShiftTypes)
        .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
        .where(eq(userShiftTypes.userId, req.user.id));


      res.json({
        ...user,
        specialties: userSpecialtiesList,
        shiftTypes: userShiftTypesList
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
  app.put("/api/user/profile", requireAuth, async (req, res) => {
    try {
      const {
        email,
        fullName,
        professionId,
        specialtyIds,
        shiftTypeIds,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultRadius,
        preferred_city_id,
      } = req.body;

      // Begin transaction
      await db.transaction(async (tx) => {
        // Update user profile
        await tx
          .update(users)
          .set({
            email,
            fullName,
            professionId,
            yearsOfExperience,
            certifications,
            defaultLocationName,
            defaultRadius,
            preferred_city_id: preferred_city_id || null,
            updatedAt: new Date()
          })
          .where(eq(users.id, req.user.id));

        // Update specialties
        if (specialtyIds) {
          await tx
            .delete(userSpecialties)
            .where(eq(userSpecialties.userId, req.user.id));

          if (specialtyIds.length > 0) {
            await tx.insert(userSpecialties)
              .values(
                specialtyIds.map((specialtyId: number) => ({
                  userId: req.user.id,
                  specialtyId
                }))
              );
          }
        }

        // Update shift types
        if (shiftTypeIds) {
          await tx
            .delete(userShiftTypes)
            .where(eq(userShiftTypes.userId, req.user.id));

          if (shiftTypeIds.length > 0) {
            await tx.insert(userShiftTypes)
              .values(
                shiftTypeIds.map((shiftTypeId: number, index: number) => ({
                  userId: req.user.id,
                  shiftTypeId,
                  isPrimary: index === 0
                }))
              );
          }
        }
      });

      // Fetch updated user data with all relations
      const [updatedUser] = await db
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
          preferred_city_id: users.preferred_city_id,
          role: users.role,
        })
        .from(users)
        .where(eq(users.id, req.user.id))
        .limit(1);

      if (!updatedUser) {
        return res.status(404).json({ error: "User not found" });
      }

      // Get updated specialties
      const userSpecialtiesList = await db
        .select({
          id: specialties.id,
          name: specialties.name,
        })
        .from(userSpecialties)
        .innerJoin(specialties, eq(userSpecialties.specialtyId, specialties.id))
        .where(eq(userSpecialties.userId, req.user.id));

      // Get updated shift types
      const userShiftTypesList = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          isPrimary: userShiftTypes.isPrimary,
        })
        .from(userShiftTypes)
        .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
        .where(eq(userShiftTypes.userId, req.user.id));

      // Return the complete user object with relations
      res.json({
        ...updatedUser,
        specialties: userSpecialtiesList,
        shiftTypes: userShiftTypesList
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

  app.get("/api/hospitals", async (req, res) => {
    try {
      const { lat, lng, radius = 50 } = req.query;
      console.log(`Fetching hospitals with filters:`, { lat, lng, radius });

      // Start with a base query that joins hospitals with job listings
      let query = db
        .select({
          id: hospitals.id,
          name: hospitals.name,
          location: hospitals.location,
          jobCount: sql<number>`count(${jobListings.id})`
        })
        .from(hospitals)
        .innerJoin(jobListings, eq(hospitals.id, jobListings.hospital_id))
        .where(eq(jobListings.status, 'open'))
        .groupBy(hospitals.id)
        .having(sql`count(${jobListings.id}) > 0`); // Only include hospitals with at least one active job

      // Add location filter if coordinates provided
      if (lat && lng) {
        const radiusInMeters = parseFloat(radius as string) * 1609.34; // Convert miles to meters
        query = query.where(
          sql`ST_DWithin(
            ST_SetSRID(ST_MakePoint((${hospitals.location}->>'lng')::float, (${hospitals.location}->>'lat')::float), 4326)::geography,
            ST_SetSRID(ST_MakePoint(${parseFloat(lng as string)}, ${parseFloat(lat as string)}), 4326)::geography,
            ${radiusInMeters}
          )`
        );
      }

      const hospitalsList = await query;
      console.log(`Found ${hospitalsList.length} hospitals with active jobs${lat ? ` within ${radius} miles` : ''}`);

      if (hospitalsList.length > 0) {
        console.log("Sample hospital data:", {
          id: hospitalsList[0].id,
          name: hospitalsList[0].name,
          jobCount: hospitalsList[0].jobCount
        });
      }

      // Transform the response to match the expected format
      const response = hospitalsList.map(hospital => ({
        id: hospital.id,
        name: hospital.name,
        location: hospital.location,
        jobCount: Number(hospital.jobCount)
      }));

      return res.json(response);
    } catch (error) {
      console.error('Error fetching hospitals:', error);
      res.status(500).json({
        error: "Failed to fetch hospitals",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Update the hospitals/:id endpoint to properly include rating information
  app.get("/api/hospitals/:id", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      // Get base hospital data
      const [hospitalData] = await db.select({
        id: hospitals.id,
        name: hospitals.name,
        location: hospitals.location
      })
        .from(hospitals)
        .where(eq(hospitals.id, hospitalId));

      if (!hospitalData) {
        return res.status(404).json({ error: "Hospital not found" });
      }

      // Get rating data
      const [ratingData] = await db.select({
        averageRating: hospitalRatings.averageRating,
        totalReviews: hospitalRatings.totalReviews
      })
        .from(hospitalRatings)
        .where(eq(hospitalRatings.hospitalId, hospitalId));

      // Get reviews
      const reviews = await db.select({
        id: hospitalReviews.id,
        rating: hospitalReviews.rating,
        comment: hospitalReviews.comment,
        providerRole: hospitalReviews.provider_role,
        createdAt: hospitalReviews.created_at,
        isVerified: hospitalReviews.is_verified
      })
        .from(hospitalReviews)
        .where(eq(hospitalReviews.hospitalId, hospitalId))
        .orderBy(desc(hospitalReviews.created_at));

      // Format the response
      const response = {
        ...hospitalData,
        rating: {
          average: ratingData ? Number(ratingData.averageRating) : 0,
          total: ratingData ? Number(ratingData.totalReviews) : 0
        },
        reviews: reviews
      };

      return res.json(response);

    } catch (error) {
      console.error('Error fetching hospital details:', error);
      res.status(500).json({
        error: "Failed to fetch hospital details",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get latest CV document
  app.get("/api/documents/cv", requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      console.log('Fetching latest CV document for user:', userId);

      const [document] = await db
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
          storage_path: credentialDocuments.storage_path,
          blob_path: credentialDocuments.blob_path
        })
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.uploaded_by, userId),
          eq(credentialDocuments.document_type, 'cv')
        ))
        .orderBy(desc(credentialDocuments.created_at))
        .limit(1);

      if (!document) {
        console.log('No CV document found for user:', userId);
        return res.status(404).json({ error: "No CV document found" });
      }

      const blobPath = document.storage_path || document.blob_path;

      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      console.log('Using blob paths:', { pdf: blobPath });

      try {
        // Generate SAS URL for PDF
        const pdfUrl = await generateSasUrl(blobPath, {
          permissions: 'read',
          expiresInMinutes: 60
        });

        console.log('Generated SAS URL for CV document');

        res.json({
          url: pdfUrl,
          mimeType: document.mime_type
        });

      } catch (error) {
        console.error('Error generating SAS URLs:', error);
        res.status(500).json({
          error: "Failed to get document URLs",
          details: error instanceof Error ? error.message : String(error)
        });
      }

    } catch (error) {
      console.error('Error fetching latest CV:', error);
      res.status(500).json({
        error: "Failed to fetch latest CV",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get all cities
  app.get("/api/cities", async (req, res) => {
    try {
      const citiesList = await db
        .select({
          id: cities.id,
          name: cities.name,
          location: cities.location,
        })
        .from(cities)
        .orderBy(cities.name);

      return res.json(citiesList);
    } catch (error) {
      console.error('Error fetching cities:', error);
      res.status(500).json({
        error: "Failed to fetch cities",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add professions endpoint after the cities endpoint
  app.get("/api/professions", async (req, res) => {
    try {
      const professionsList = await db
        .select({
          id: professions.id,
          name: professions.name,
        })
        .from(professions)
        .orderBy(professions.name);

      return res.json(professionsList);
    } catch (error) {
      console.error('Error fetching professions:', error);
      res.status(500).json({
        error: "Failed to fetch professions",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Protected route example
  app.get("/api/user", requireAuth, async (req, res) => {
    try {
      const [user] = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          role: users.role,
          hospitalId: users.hospitalId
        })
        .from(users)
        .where(eq(users.id, req.user.id))
        .limit(1);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json(user);
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({
        error: "Failed to fetch user",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Shift Types Routes
  app.get("/api/shift-types", requireAuth, async (req, res) => {
    try {
      const { userPreferred } = req.query;

      // If userPreferred=true, only return user's preferred shift types
      if (userPreferred === 'true' && req.user?.id) {
        const userShiftTypesList = await db
          .select({
            id: shiftTypes.id,
            name: shiftTypes.name,
            code: shiftTypes.code,
            description: shiftTypes.description,
            isActive: shiftTypes.isActive,
            displayOrder: shiftTypes.displayOrder,
            isPrimary: userShiftTypes.isPrimary
          })
          .from(userShiftTypes)
          .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
          .where(eq(userShiftTypes.userId, req.user.id))
          .orderBy(shiftTypes.displayOrder);

        console.log('Fetched user shift types:', userShiftTypesList);
        return res.json(userShiftTypesList);
      }

      // Otherwise return all shift types
      const shiftTypesList = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          description: shiftTypes.description,
          isActive: shiftTypes.isActive,
          displayOrder: shiftTypes.displayOrder
        })
        .from(shiftTypes)
        .orderBy(shiftTypes.displayOrder);

      console.log('Fetched all shift types:', shiftTypesList);
      res.json(shiftTypesList);
    } catch (error) {
      console.error('Error fetching shift types:', error);
      res.status(500).json({
        error: "Failed to fetch shift types",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Add new endpoint to manage user shift types
  app.post("/api/user/shift-types", requireAuth, async (req, res) => {
    try {
      const { shiftTypeIds } = req.body;

      // Begin transaction
      await db.transaction(async (tx) => {
        // Remove existing shift types for user
        await tx.delete(userShiftTypes)
          .where(eq(userShiftTypes.userId, req.user.id));

        // Add new shift types
        if (shiftTypeIds && shiftTypeIds.length > 0) {
          await tx.insert(userShiftTypes)
            .values(
              shiftTypeIds.map((shiftTypeId: number, index: number) => ({
                userId: req.user.id,
                shiftTypeId,
                isPrimary: index === 0 // First one is primary
              }))
            );
        }
      });

      // Fetch updated shift types
      const updatedShiftTypes = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          isPrimary: userShiftTypes.isPrimary,
        })
        .from(userShiftTypes)
        .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
        .where(eq(userShiftTypes.userId, req.user.id))
        .orderBy(userShiftTypes.isPrimary);

      res.json(updatedShiftTypes);

    } catch (error) {
      console.error('Error updating user shift types:', error);
      res.status(500).json({
        error: "Failed to update user shift types",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get user profile
  app.get("/api/user/profile", requireAuth, async (req, res) => {
    try {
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
          preferredShiftTypeId: users.preferredShiftTypeId,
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

      //Get User Shift Types
      const userShiftTypesList = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          isPrimary: userShiftTypes.isPrimary,
        })
        .from(userShiftTypes)
        .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
        .where(eq(userShiftTypes.userId, req.user.id));


      res.json({
        ...user,
        specialties: userSpecialtiesList,
        shiftTypes: userShiftTypesList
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
  app.put("/api/user/profile", requireAuth, async (req, res) => {
    try {
      const {
        email,
        fullName,
        professionId,
        specialtyIds,
        shiftTypeIds,
        yearsOfExperience,
        certifications,
        defaultLocationName,
        defaultRadius,
        preferred_city_id,
      } = req.body;

      // Begin transaction
      await db.transaction(async (tx) => {
        // Update user profile
        await tx
          .update(users)
          .set({
            email,
            fullName,
            professionId,
            yearsOfExperience,
            certifications,
            defaultLocationName,
            defaultRadius,
            preferred_city_id: preferred_city_id || null,
            updatedAt: new Date()
          })
          .where(eq(users.id, req.user.id));

        // Update specialties
        if (specialtyIds) {
          await tx
            .delete(userSpecialties)
            .where(eq(userSpecialties.userId, req.user.id));

          if (specialtyIds.length > 0) {
            await tx.insert(userSpecialties)
              .values(
                specialtyIds.map((specialtyId: number) => ({
                  userId: req.user.id,
                  specialtyId
                }))
              );
          }
        }

        // Update shift types
        if (shiftTypeIds) {
          await tx
            .delete(userShiftTypes)
            .where(eq(userShiftTypes.userId, req.user.id));

          if (shiftTypeIds.length > 0) {
            await tx.insert(userShiftTypes)
              .values(
                shiftTypeIds.map((shiftTypeId: number, index: number) => ({
                  userId: req.user.id,
                  shiftTypeId,
                  isPrimary: index === 0
                }))
              );
          }
        }
      });

      // Fetch updated user data with all relations
      const [updatedUser] = await db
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
          preferred_city_id: users.preferred_city_id,
          role: users.role,
        })
        .from(users)
        .where(eq(users.id, req.user.id))
        .limit(1);

      if (!updatedUser) {
        return res.status(404).json({ error: "User not found" });
      }

      // Get updated specialties
      const userSpecialtiesList = await db
        .select({
          id: specialties.id,
          name: specialties.name,
        })
        .from(userSpecialties)
        .innerJoin(specialties, eq(userSpecialties.specialtyId, specialties.id))
        .where(eq(userSpecialties.userId, req.user.id));

      // Get updated shift types
      const userShiftTypesList = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,
          code: shiftTypes.code,
          isPrimary: userShiftTypes.isPrimary,
        })
        .from(userShiftTypes)
        .innerJoin(shiftTypes, eq(userShiftTypes.shiftTypeId, shiftTypes.id))
        .where(eq(userShiftTypes.userId, req.user.id));

      // Return the complete user object with relations
      res.json({
        ...updatedUser,
        specialties: userSpecialtiesList,
        shiftTypes: userShiftTypesList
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

  app.get("/api/hospitals", async (req, res) => {
    try {
      const { lat, lng, radius = 50 } = req.query;
      console.log(`Fetching hospitals with filters:`, { lat, lng, radius });

      // Start with a base query that joins hospitals with job listings
      let query = db
        .select({
          id: hospitals.id,
          name: hospitals.name,
          location: hospitals.location,
          jobCount: sql<number>`count(${jobListings.id})`
        })
        .from(hospitals)
        .innerJoin(jobListings, eq(hospitals.id, jobListings.hospital_id))
        .where(eq(jobListings.status, 'open'))
        .groupBy(hospitals.id)
        .having(sql`count(${jobListings.id}) > 0`); // Only include hospitals with at least one active job

      // Add location filter if coordinates provided
      if (lat && lng) {
        const radiusInMeters = parseFloat(radius as string) * 1609.34; // Convert miles to meters
        query = query.where(
          sql`ST_DWithin(
            ST_SetSRID(ST_MakePoint((${hospitals.location}->>'lng')::float, (${hospitals.location}->>'lat')::float), 4326)::geography,
            ST_SetSRID(ST_MakePoint(${parseFloat(lng as string)}, ${parseFloat(lat as string)}), 4326)::geography,
            ${radiusInMeters}
          )`
        );
      }

      const hospitalsList = await query;
      console.log(`Found ${hospitalsList.length} hospitals with active jobs${lat ? ` within ${radius} miles` : ''}`);

      if (hospitalsList.length > 0) {
        console.log("Sample hospital data:", {
          id: hospitalsList[0].id,
          name: hospitalsList[0].name,
          jobCount: hospitalsList[0].jobCount
        });
      }

      // Transform the response to match the expected format
      const response = hospitalsList.map(hospital => ({
        id: hospital.id,
        name: hospital.name,
        location: hospital.location,
        jobCount: Number(hospital.jobCount)
      }));

      return res.json(response);
    } catch (error) {
      console.error('Error fetching hospitals:', error);
      res.status(500).json({
        error: "Failed to fetch hospitals",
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
    try {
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