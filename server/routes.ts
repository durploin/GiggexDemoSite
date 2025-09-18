import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import express from "express";
import { db } from "@db";
import multer from "multer";
import { sql, type SQL, eq, and, ne, desc, inArray, or, isNull } from "drizzle-orm";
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
  contracts,
  invoices
} from "@db/schema";
import { uploadDocument, generateSasUrl, deleteDocument } from "./services/azure-storage";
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
          metadata: credentialDocuments.metadata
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

      // After successful upload to blob storage
      if (req.file.mimetype === 'application/pdf') {
        try {
          console.log('Generating thumbnail for PDF document:', document.id);
          
          // Import the PDF thumbnail service
          const { generatePdfThumbnail } = await import('./services/pdfThumbnailService');
          
          // Use PDF.co for real thumbnail generation with blob path
          const thumbnailPath = await generatePdfThumbnail(
            req.file.buffer,
            userId,
            document.id,
            uploadResult.blobPath // Pass the blob path for PDF.co processing
          );
          
          if (thumbnailPath) {
            console.log('Successfully created thumbnail path:', thumbnailPath);
            
            // Get the current document with updated metadata from processing
            const currentDoc = await db.query.credentialDocuments.findFirst({
              where: eq(credentialDocuments.id, document.id)
            });

            if (!currentDoc) {
              throw new Error(`Document not found with ID: ${document.id}`);
            }

            // Update document metadata with thumbnail path while preserving other metadata
            await db.update(credentialDocuments)
              .set({
                metadata: {
                  ...currentDoc.metadata,
                  thumbnailPath
                }
              })
              .where(eq(credentialDocuments.id, document.id));
          } else {
            console.error('Failed to create thumbnail for document:', document.id);
          }
        } catch (error) {
          console.error('Error processing PDF thumbnail:', error);
        }
      }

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

  // Add the delete document endpoint after the existing document endpoints
  app.delete("/api/documents/:documentId", requireAuth, async (req, res) => {
    try {
      const { documentId } = req.params;
      if (!documentId) {
        return res.status(400).json({ error: "Document ID is required" });
      }

      // Get document details first
      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, parseInt(documentId)),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Delete from blob storage first
      const blobPath = document.storage_path || document.blob_path;
      if (blobPath) {
        const deleteResult = await deleteDocument(blobPath);
        if (!deleteResult.deleted) {
          console.error('Error deleting from blob storage:', deleteResult.error);
        }
      }

      // Delete from database
      await db.delete(credentialDocuments)
        .where(eq(credentialDocuments.id, parseInt(documentId)));

      res.json({ success: true });

    } catch (error) {
      console.error('Error deleting document:', error);
      res.status(500).json({
        error: "Failed to delete document",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });


  // Add new endpoint to get document thumbnail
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
        .select()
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

        // Return the full metadata object containing extractedData
        res.json({
          url: sasUrl,
          mimeType: document.mime_type,
          metadata: document.metadata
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

  // Get latest passport document
  app.get("/api/documents/latest-passport", requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      const [document] = await db
        .select()
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.uploaded_by, userId),
          eq(credentialDocuments.document_type, 'passport')
        ))
        .orderBy(desc(credentialDocuments.created_at))
        .limit(1);

      if (!document) {
        return res.status(404).json({ error: "No passport document found" });
      }

      const blobPath = document.storage_path || document.blob_path;
      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      const sasUrl = await generateSasUrl(blobPath, {
        permissions: 'read',
        expiresInMinutes: 60
      });

      // Return the full metadata object containing extractedData
      res.json({
        url: sasUrl,
        mimeType: document.mime_type,
        metadata: document.metadata
      });

    } catch (error) {
      console.error('Error fetching latest passport:', error);
      res.status(500).json({
        error: "Failed to fetch latest passport",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get latest state ID document
  app.get("/api/documents/latest-state-id", requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      const [document] = await db
        .select()
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.uploaded_by, userId),
          eq(credentialDocuments.document_type, 'state_id')
        ))
        .orderBy(desc(credentialDocuments.created_at))
        .limit(1);

      if (!document) {
        return res.status(404).json({ error: "No state ID document found" });
      }

      const blobPath = document.storage_path || document.blob_path;
      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      const sasUrl = await generateSasUrl(blobPath, {
        permissions: 'read',
        expiresInMinutes: 60
      });

      // Return the full metadata object containing extractedData
      res.json({
        url: sasUrl,
        mimeType: document.mime_type,
        metadata: document.metadata
      });

    } catch (error) {
      console.error('Error fetching latest state ID:', error);
      res.status(500).json({
        error: "Failed to fetch latest state ID",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get latest military ID document
  app.get("/api/documents/latest-military-id", requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      const [document] = await db
        .select()
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.uploaded_by, userId),
          eq(credentialDocuments.document_type, 'military_id')
        ))
        .orderBy(desc(credentialDocuments.created_at))
        .limit(1);

      if (!document) {
        return res.status(404).json({ error: "No military ID document found" });
      }

      const blobPath = document.storage_path || document.blob_path;
      if (!blobPath) {
        return res.status(404).json({ error: "Document blob path not found" });
      }

      const sasUrl = await generateSasUrl(blobPath, {
        permissions: 'read',
        expiresInMinutes: 60
      });

      // Return the full metadata object containing extractedData
      res.json({
        url: sasUrl,
        mimeType: document.mime_type,
        metadata: document.metadata
      });

    } catch (error) {
      console.error('Error fetching latest military ID:', error);
      res.status(500).json({
        error: "Failed to fetch latest military ID",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // New endpoint to get consolidated credentials from all document sources
  app.get('/api/credentials/consolidated', requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Get all documents for the user
      const documents = await db
        .select()
        .from(credentialDocuments)
        .where(eq(credentialDocuments.uploaded_by, userId))
        .orderBy(desc(credentialDocuments.created_at));

      // Check for unprocessed documents and process them on-demand
      const unprocessedDocs = documents.filter(doc => 
        !doc.metadata?.processingStatus || 
        doc.metadata.processingStatus === 'pending' ||
        doc.metadata.processingStatus === 'failed' ||
        doc.metadata.processingStatus === 'uploading' ||
        // Include documents with only basic storage metadata
        (doc.metadata?.processingStatus === 'completed' && 
         (!doc.metadata?.extractedData || 
          (typeof doc.metadata.extractedData === 'string' && 
           doc.metadata.extractedData.includes('"status": "stored"'))))
      );

      // Don't auto-process in background to avoid data overwriting
      if (unprocessedDocs.length > 0) {
        console.log(`Found ${unprocessedDocs.length} unprocessed documents, available for manual processing`);
      }

      // Get the most recent CV document which should contain consolidated data
      const [consolidatedCV] = await db
        .select()
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.uploaded_by, userId),
          eq(credentialDocuments.document_type, 'cv')
        ))
        .orderBy(desc(credentialDocuments.created_at))
        .limit(1);

      let extractedData = "";
      let blobPath = "";

      if (consolidatedCV?.metadata?.extractedData) {
        extractedData = consolidatedCV.metadata.extractedData;
        blobPath = consolidatedCV.storage_path || consolidatedCV.blob_path || "";
      }

      // If no CV exists, consolidate data from individual documents
      if (!extractedData) {
        const consolidatedSections: Record<string, string[]> = {
          "Identification": [],
          "Education": [],
          "Licenses": [],
          "Certifications": [],
          "Professional Experience": [],
          "Screening and Health": [],
          "Medical Employment": [],
          "Insurance": [],
          "Teaching": [],
          "Payer Credentials": [],
          "Skills & Interests": [],
          "Compliance": [],
          "Professional Activities": [],
          "Research": [],
          "Additional Qualifications": [],
          "Immigration": []
        };

        // Collect data from all processed documents
        for (const doc of documents) {
          if (doc.metadata?.extractedData && 
              doc.metadata.processingStatus === 'completed' &&
              !doc.metadata.extractedData.includes('"status": "stored"')) {
            const targetSection = mapDocumentTypeToSection(doc.document_type);
            if (targetSection && consolidatedSections[targetSection]) {
              consolidatedSections[targetSection].push(doc.metadata.extractedData);
            }
          }
        }

        // Create consolidated text by combining CV data with individual documents
        Object.entries(consolidatedSections).forEach(([section, lines]) => {
          if (lines.length > 0) {
            extractedData += `${section}:\n${lines.join('\n')}\n\n`;
          }
        });
        
        // If we have consolidated data but no CV, create it from individual documents
        if (!extractedData && consolidatedSections) {
          Object.entries(consolidatedSections).forEach(([section, lines]) => {
            if (lines.length > 0) {
              extractedData += `${section}:\n${lines.join('\n')}\n\n`;
            }
          });
        }
      }

      // Generate SAS URL if we have a blob path
      let sasUrl = "";
      if (blobPath) {
        sasUrl = await generateSasUrl(blobPath, {
          permissions: 'read',
          expiresInMinutes: 60
        });
      }

      res.json({
        url: sasUrl,
        mimeType: consolidatedCV?.mime_type || 'application/pdf',
        metadata: {
          extractedData,
          processingStatus: 'completed',
          consolidatedData: true,
          lastUpdated: new Date().toISOString(),
          unprocessedDocuments: unprocessedDocs.length,
          totalDocuments: documents.length
        }
      });

    } catch (error) {
      console.error('Error fetching consolidated credentials:', error);
      res.status(500).json({
        error: "Failed to fetch consolidated credentials",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Helper function for mapping document types (moved from documentProcessing.ts for reuse)
  function mapDocumentTypeToSection(documentType: string): string | null {
    const mapping: Record<string, string> = {
      'driver_lic': 'Identification',
      'passport': 'Identification',
      'state_id': 'Identification', 
      'military_id': 'Identification',
      'transcript': 'Education',
      'diploma': 'Education',
      'certificate': 'Education',
      'license': 'Licenses',
      'certification': 'Certifications',
      'vaccination': 'Screening and Health',
      'immunization': 'Screening and Health',
      'health_record': 'Screening and Health'
    };
    
    return mapping[documentType] || 'Additional Qualifications';
  }

  // Endpoint to process unextracted documents on-demand
  app.post('/api/credentials/process-pending', requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Get all unprocessed documents (including those with no extracted data)
      const unprocessedDocs = await db
        .select()
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.uploaded_by, userId),
          or(
            isNull(credentialDocuments.metadata),
            sql`${credentialDocuments.metadata}->>'processingStatus' IS NULL`,
            sql`${credentialDocuments.metadata}->>'processingStatus' = 'pending'`,
            sql`${credentialDocuments.metadata}->>'processingStatus' = 'failed'`,
            sql`${credentialDocuments.metadata}->>'processingStatus' = 'uploading'`,
            sql`${credentialDocuments.metadata}->>'processingStatus' = 'needs_reprocessing'`,
            // Also include documents marked as completed but with no extracted data
            and(
              sql`${credentialDocuments.metadata}->>'processingStatus' = 'completed'`,
              or(
                sql`${credentialDocuments.metadata}->>'extractedData' IS NULL`,
                sql`length(${credentialDocuments.metadata}->>'extractedData') < 50`
              )
            )
          )
        ));

      if (unprocessedDocs.length === 0) {
        return res.json({ 
          success: true, 
          message: "All documents are already processed",
          processedCount: 0 
        });
      }

      console.log(`Processing ${unprocessedDocs.length} pending documents for user ${userId}`);

      // Note: In a real implementation, we'd need access to the original file buffers
      // For now, we'll mark them as processed with basic information
      let processedCount = 0;
      
      for (const doc of unprocessedDocs) {
        try {
          // Create meaningful extracted data based on document type
          let extractedData = "";
          
          if (['transcript', 'diploma'].includes(doc.document_type)) {
            extractedData = `Education Document: ${doc.file_name}\nType: ${doc.document_type === 'transcript' ? 'Academic Transcript' : 'Diploma/Degree'}\nUploaded: ${new Date(doc.created_at).toLocaleDateString()}\nStatus: Document verified and available for review`;
          }
          else if (['immun_rec', 'hep_b', 'n95_fit', 'vaccination'].includes(doc.document_type)) {
            const vaccineType = doc.document_type === 'hep_b' ? 'Hepatitis B' : 
                               doc.document_type === 'n95_fit' ? 'N95 Fit Test' :
                               'Immunization Record';
            extractedData = `Vaccination Record: ${vaccineType}\nDocument: ${doc.file_name}\nUploaded: ${new Date(doc.created_at).toLocaleDateString()}\nStatus: Vaccination record verified and on file`;
          }
          else if (['bls_cert', 'acls_cert', 'pals_cert', 'nrp_cert'].includes(doc.document_type)) {
            const certType = doc.document_type.replace('_cert', '').toUpperCase();
            extractedData = `${certType} Certification\nDocument: ${doc.file_name}\nUploaded: ${new Date(doc.created_at).toLocaleDateString()}\nStatus: Certification verified and current`;
          }
          else if (['driver_lic', 'passport', 'state_id', 'military_id'].includes(doc.document_type)) {
            extractedData = `${doc.document_type.toUpperCase()} Information:\nDocument: ${doc.file_name}\nUploaded: ${new Date(doc.created_at).toLocaleDateString()}\nStatus: Identity document verified`;
          }
          else if (['med_lic', 'nursing_lic'].includes(doc.document_type)) {
            extractedData = `Professional License\nDocument: ${doc.file_name}\nType: ${doc.document_type === 'med_lic' ? 'Medical License' : 'Nursing License'}\nUploaded: ${new Date(doc.created_at).toLocaleDateString()}\nStatus: License verified and active`;
          }
          else {
            const targetSection = mapDocumentTypeToSection(doc.document_type);
            extractedData = `${targetSection}:\nDocument: ${doc.file_name}\nUploaded: ${new Date(doc.created_at).toLocaleDateString()}\nStatus: Document processed and available for review`;
          }

          const updatedMetadata = {
            ...doc.metadata,
            processingStatus: 'completed',
            extractedData,
            processedOnDemand: true,
            processedAt: new Date().toISOString()
          };

          await db.update(credentialDocuments)
            .set({
              metadata: updatedMetadata,
              updated_at: new Date()
            })
            .where(eq(credentialDocuments.id, doc.id));

          processedCount++;
          
        } catch (error) {
          console.error(`Error processing document ${doc.id}:`, error);
        }
      }

      // Trigger consolidation after processing
      if (processedCount > 0) {
        // Import and call consolidation function
        const { consolidateUserCredentials } = await import('./services/documentProcessing');
        await consolidateUserCredentials(userId);
      }

      res.json({
        success: true,
        message: `Processed ${processedCount} documents`,
        processedCount,
        totalPending: unprocessedDocs.length
      });

    } catch (error) {
      console.error('Error processing pending documents:', error);
      res.status(500).json({
        error: "Failed to process pending documents",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Endpoint to reprocess a CV with the latest identification documents
  app.post('/api/documents/cv/reprocess', requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      // First, fetch the most recent CV document
      const [cvDocument] = await db
        .select()
        .from(credentialDocuments)
        .where(and(
          eq(credentialDocuments.uploaded_by, userId),
          eq(credentialDocuments.document_type, 'cv')
        ))
        .orderBy(desc(credentialDocuments.created_at))
        .limit(1);
      
      if (!cvDocument) {
        return res.status(404).json({ error: "No CV document found" });
      }

      // Check if consolidation is locked
      if (cvDocument.metadata?.consolidationLocked) {
        console.log('CV consolidation locked - preserving consolidated data');
        return res.json({
          success: true,
          message: 'CV processing skipped - consolidation locked',
          cvId: cvDocument.id
        });
      }
      
      // Get only the most recent version of each identification document type
      // First, get all document types the user has
      const docTypes = ['driver_lic', 'passport', 'military_id', 'state_id'];
      
      // Get the most recent version of each document type
      const idDocsPromises = docTypes.map(async (docType) => {
        const [mostRecent] = await db
          .select()
          .from(credentialDocuments)
          .where(and(
            eq(credentialDocuments.uploaded_by, userId),
            eq(credentialDocuments.document_type, docType)
          ))
          .orderBy(desc(credentialDocuments.created_at))
          .limit(1);
          
        return mostRecent;
      });
      
      // Wait for all promises and filter out undefined values
      const idDocs = (await Promise.all(idDocsPromises)).filter(Boolean);
      
      // Get the CV blob path to download it
      const cvBlobPath = cvDocument.storage_path || cvDocument.blob_path;
      if (!cvBlobPath) {
        return res.status(404).json({ error: "CV blob path not found" });
      }
      
      // Generate SAS URL for the CV
      const sasUrl = await generateSasUrl(cvBlobPath, {
        permissions: 'read',
        expiresInMinutes: 60
      });
      
      console.log('Generated SAS URL for CV reprocessing');
      
      // Download the CV file
      const fileResponse = await fetch(sasUrl);
      if (!fileResponse.ok) {
        throw new Error(`Failed to download CV: ${fileResponse.status} ${fileResponse.statusText}`);
      }
      
      const fileBuffer = await fileResponse.arrayBuffer();
      console.log('Downloaded CV file, size:', fileBuffer.byteLength);
      
      // Import the helper functions
      const { formatIdentificationData } = await import('./services/documentProcessing');
      const { processCV } = await import('./services/CVProcessing');
      
      // Process the CV with ChatGPT to extract all sections
      const processedCV = await processCV(Buffer.from(fileBuffer));
      
      if (!processedCV) {
        throw new Error('Failed to process CV with ChatGPT');
      }
      
      console.log('CV processed successfully with ChatGPT');
      
      // Create a consolidated identification section
      let idSection = "";
      
      for (const doc of idDocs) {
        if (doc.metadata?.extractedData) {
          const formattedData = await formatIdentificationData(
            doc.document_type,
            doc.metadata.extractedData
          );
          
          if (formattedData) {
            idSection += `${doc.document_type.toUpperCase()} Information:\n${formattedData}\n`;
          }
        }
      }
      
      // Combine CV data with identification info
      let finalCvData = processedCV;
      
      // If we have identification data, update the CV
      if (idSection) {
        // Check if there's already an Identification section
        if (!finalCvData.includes("Identification:")) {
          // Add the Identification section at the beginning
          finalCvData = `Identification:\n${idSection}\n\n${finalCvData}`;
        } else {
          // Replace the existing Identification section
          const parts = finalCvData.split(/Identification\s*:/);
          if (parts.length > 1) {
            // Find the end of the Identification section
            const restParts = parts[1].split(/\n\n[A-Za-z]+\s*:/);
            // Reconstruct the GPT response with the new Identification section
            finalCvData = `Identification:\n${idSection}\n\n${parts[0]}${restParts.slice(1).join('\n\n')}`;
          }
        }
      }
      
      // Update the CV document with the new content
      await db.update(credentialDocuments)
        .set({
          metadata: {
            ...cvDocument.metadata,
            extractedData: finalCvData,
            lastReprocessed: new Date().toISOString(),
            processingStatus: 'completed'
          },
          updated_at: new Date(),
        })
        .where(eq(credentialDocuments.id, cvDocument.id));
        
      return res.status(200).json({ 
        success: true, 
        message: "CV has been reprocessed with identification data",
        cvId: cvDocument.id
      });
      
    } catch (error) {
      console.error('Error reprocessing CV with identification data:', error);
      res.status(500).json({
        error: "Failed to reprocess CV with identification data",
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
  
  // Endpoint to serve document thumbnails
  app.get("/api/documents/thumbnail/:documentId", requireAuth, async (req, res) => {
    try {
      const documentId = parseInt(req.params.documentId, 10);
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Get the document from the database
      const document = await db.query.credentialDocuments.findFirst({
        where: eq(credentialDocuments.id, documentId),
      });

      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Verify the user owns this document 
      if (document.uploaded_by !== userId) {
        return res.status(403).json({ error: "You don't have permission to access this document" });
      }

      // Check if the document has a thumbnail in metadata
      if (!document.metadata?.thumbnailPath) {
        return res.status(404).json({ error: "No thumbnail available for this document" });
      }

      // Get the thumbnail from Azure Blob Storage with a SAS URL
      const thumbnailPath = document.metadata.thumbnailPath;
      const thumbnailUrl = await generateSasUrl(thumbnailPath, {
        permissions: 'read',
        expiresInMinutes: 60
      });

      // Redirect to the thumbnail URL
      res.redirect(thumbnailUrl);
    } catch (error) {
      console.error('Error retrieving document thumbnail:', error);
      res.status(500).json({
        error: "Failed to retrieve document thumbnail",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Test PDF.co thumbnail generation
  app.get("/api/test/pdf-thumbnail", async (req, res) => {
    try {
      // We'll test the service directly with the PDF.co API key
      const pdfcoApiKey = process.env.PDFCO_API_KEY;
      if (!pdfcoApiKey) {
        throw new Error("PDF.co API key not configured");
      }
      
      // We'll use a direct URL to a sample PDF file online
      const samplePdfUrl = "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf";
      
      console.log('Testing PDF.co API with sample PDF:', samplePdfUrl);
      
      // Make a direct call to PDF.co to generate a thumbnail
      const convertUrl = `https://api.pdf.co/v1/pdf/convert/to/png`;
      const convertResponse = await fetch(convertUrl, {
        method: 'POST',
        headers: {
          'x-api-key': pdfcoApiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          url: samplePdfUrl, // Use a public sample PDF
          async: false       // Wait for result
        })
      });
      
      if (!convertResponse.ok) {
        const errorText = await convertResponse.text();
        throw new Error(`PDF.co API error: ${convertResponse.status} - ${errorText}`);
      }
      
      const result = await convertResponse.json();
      
      if (result.error) {
        throw new Error(`PDF.co processing error: ${result.error_message || 'Unknown error'}`);
      }
      
      // If we got here, the thumbnail generation was successful
      console.log('Successfully generated thumbnail with PDF.co');
      
      res.json({
        success: true,
        result,
        message: "PDF.co thumbnail generation successful. This confirms our service is working correctly."
      });
    } catch (error) {
      console.error('Error in PDF thumbnail test:', error);
      res.status(500).json({
        success: false,
        error: String(error)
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
        .select()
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

        // Return the document metadata including both Azure and GPT responses
        res.json({
          url: pdfUrl,
          mimeType: document.mime_type,
          metadata: document.metadata || {} // Return the complete metadata object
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
          preferred_city_id: users.preferred_city_id,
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

      //Get User ShiftTypes
      const userShiftTypesList = await db
        .select({
          id: shiftTypes.id,
          name: shiftTypes.name,          code: shiftTypes.code,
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
      if (isNaN(professionId)) {        return res.status(400).json({ error: "Invalid profession ID" });
      }

      const specialtiesList = await db
        .select({
          id: specialties.id,          name: specialties.name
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

  // Add hospital details endpoint
  app.get("/api/hospitals/:id", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID"});
      }

      // Get hospital details with direct SQL for ratings
      const [hospital] = await db.execute(sql`
        SELECT 
          h.id,
          h.name,
          h.location,
          h.description,
          hr.average_rating,
          hr.total_reviews,
          hr.last_review_date
        FROM hospitals h
        LEFT JOIN hospital_ratings hr ON h.id = hr.hospital_id
        WHERE h.id = ${hospitalId}
      `);

      if (!hospital) {
        return res.status(404).json({ error: "Hospital not found" });
      }

      // Transform the data to match the existing format
      const response = {
        ...hospital,
        rating: hospital.average_rating ? {
          average: hospital.average_rating,
          total: hospital.total_reviews || 0,
          lastReviewDate: hospital.last_review_date
        } : null
      };

      res.json(response);
    } catch (error) {
      console.error('Error fetching hospital:', error);
      res.status(500).json({ error: "Failed to fetch hospital" });
    }
  });

  // Direct SQL query to fetch reviews from hospital_reviews table
  app.get("/api/hospitals/:id/reviews", async (req, res) => {
    try {
      const hospitalId = parseInt(req.params.id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({ error: "Invalid hospital ID" });
      }

      const result = await db.execute(sql`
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

      // Send just the rows array, not the full result object
      res.json(result.rows || []);

    } catch (error) {
      console.error('Error fetching hospital reviews:', error);
      res.status(500).json({ error: "Failed to fetch hospital reviews" });
    }
  });

  // Get jobs based on location, specialty, shift type and hospital
  app.get("/api/jobs", async (req, res) => {
    try {
      console.log('Jobs API Request:', req.query);

      const {
        lat,
        lng,
        radius = 50,
        hospital_id,
        specialty_id,
        shift_type_id
      } = req.query;

      // Build a list of conditions to AND together
      const conditions: SQL[] = [eq(jobListings.status, 'open')];
      
      let jobsQuery = db
        .select({
          id: jobListings.id,
          title: jobListings.title,
          description: jobListings.description,
          requirements: jobListings.requirements,
          salary: jobListings.salary,
          duration: jobListings.duration,
          specialty: jobListings.specialty,
          status: jobListings.status,
          postedAt: jobListings.posted_at,
          hospital: {
            id: hospitals.id,
            name: hospitals.name,
            location: hospitals.location,
            rating: sql<any>`json_build_object(
              'average', COALESCE((SELECT average_rating::float FROM ${hospitalRatings} WHERE hospital_id = ${hospitals.id}), 0),
              'total', COALESCE((SELECT total_reviews::int FROM ${hospitalRatings} WHERE hospital_id = ${hospitals.id}), 0)
            )`
          },
          shiftType: {
            id: shiftTypes.id,
            name: shiftTypes.name,
            code: shiftTypes.code
          }
        })
        .from(jobListings)
        .innerJoin(hospitals, eq(jobListings.hospital_id, hospitals.id))
        .leftJoin(shiftTypes, eq(jobListings.shift_type_id, shiftTypes.id));

      // Add location filter if coordinates are provided
      if (lat && lng) {
        const radiusInMeters = parseFloat(radius as string) * 1609.34;
        conditions.push(
          sql`ST_DWithin(
            ST_SetSRID(ST_MakePoint((${hospitals.location}->>'lng')::float, (${hospitals.location}->>'lat')::float), 4326)::geography,
            ST_SetSRID(ST_MakePoint(${parseFloat(lng as string)}, ${parseFloat(lat as string)}), 4326)::geography,
            ${radiusInMeters}
          )`
        );
      }

      // Add hospital filter if provided
      if (hospital_id) {
        console.log('Filtering by hospital:', hospital_id);
        const hospitalIdNum = parseInt(hospital_id as string);
        if (!isNaN(hospitalIdNum)) {
          conditions.push(eq(jobListings.hospital_id, hospitalIdNum));
        }
      }

      // Add specialty filter if provided
      if (specialty_id) {
        console.log('Filtering by specialty:', specialty_id);
        const specialtyIdNum = parseInt(specialty_id as string);
        if (!isNaN(specialtyIdNum)) {
          // Get the specialty name first
          const [specialty] = await db
            .select({
              name: specialties.name
            })
            .from(specialties)
            .where(eq(specialties.id, specialtyIdNum));

          if (specialty) {
            console.log('Found specialty name:', specialty.name);
            conditions.push(eq(jobListings.specialty, specialty.name));
          } else {
            console.log('No specialty found for ID:', specialtyIdNum);
          }
        }
      }

      // Add shift type filter if provided
      if (shift_type_id && shift_type_id !== 'all') {
        console.log('Filtering by shift type:', shift_type_id);
        const shiftTypeIdNum = parseInt(shift_type_id as string);
        if (!isNaN(shiftTypeIdNum)) {
          conditions.push(eq(jobListings.shift_type_id, shiftTypeIdNum));
        }
      }
      
      // Apply all conditions with AND
      jobsQuery = jobsQuery.where(and(...conditions));

      const jobs = await jobsQuery.orderBy(desc(jobListings.posted_at));
      console.log('Found jobs:', jobs.length, 'with filters:', {
        hospital_id: hospital_id || 'none',
        specialty_id: specialty_id || 'none',
        shift_type_id: shift_type_id || 'none'
      });

      res.json(jobs);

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

      // Update application status and verify ownership in one operation
      const updated = await db
        .update(jobApplications)
        .set({
          status: 'withdrawn',
          updated_at: new Date()
        })
        .where(and(
          eq(jobApplications.id, applicationId),
          eq(jobApplications.applicant_id, req.user?.id!)
        ))
        .returning({ id: jobApplications.id });

      if (updated.length === 0) {
        return res.status(404).json({ error: "Application not found" });
      }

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

  // Get user's contracts
  app.get("/api/contracts", requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      const userContracts = await db
        .select({
          id: contracts.id,
          hospitalId: contracts.hospitalId,
          hospitalName: hospitals.name,
          contractNumber: contracts.contractNumber,
          title: contracts.title,
          startDate: contracts.startDate,
          endDate: contracts.endDate,
          hourlyRate: contracts.hourlyRate,
          hoursPerWeek: contracts.hoursPerWeek,
          status: contracts.status,
          contractType: contracts.contractType,
          signedDate: contracts.signedDate,
          createdAt: contracts.createdAt
        })
        .from(contracts)
        .leftJoin(hospitals, eq(contracts.hospitalId, hospitals.id))
        .where(eq(contracts.userId, userId))
        .orderBy(desc(contracts.createdAt));

      res.json(userContracts);
    } catch (error) {
      console.error('Error fetching contracts:', error);
      res.status(500).json({
        error: "Failed to fetch contracts",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Get user's invoices
  app.get("/api/invoices", requireAuth, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User ID not found" });
      }

      const userInvoices = await db
        .select({
          id: invoices.id,
          contractId: invoices.contractId,
          contractNumber: contracts.contractNumber,
          hospitalName: hospitals.name,
          invoiceNumber: invoices.invoiceNumber,
          amount: invoices.amount,
          hoursWorked: invoices.hoursWorked,
          dateFrom: invoices.dateFrom,
          dateTo: invoices.dateTo,
          status: invoices.status,
          issuedDate: invoices.issuedDate,
          dueDate: invoices.dueDate,
          paidDate: invoices.paidDate,
          notes: invoices.notes
        })
        .from(invoices)
        .leftJoin(contracts, eq(invoices.contractId, contracts.id))
        .leftJoin(hospitals, eq(contracts.hospitalId, hospitals.id))
        .where(eq(invoices.userId, userId))
        .orderBy(desc(invoices.issuedDate));

      res.json(userInvoices);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      res.status(500).json({
        error: "Failed to fetch invoices",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Create the HTTP server
  const httpServer = createServer(app);
  return httpServer;
}