import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processCV } from "./CVProcessing";
import { uploadDocument, uploadThumbnail, generateSasUrl } from './azure-storage';
import path from 'path';
import fetch from 'node-fetch';

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string, documentType: string): Promise<void> {
  const processingMetadata = {
    startTime: new Date().toISOString(),
    status: 'processing' as const
  };

  try {
    // First fetch the document details from the database
    const document = await db.query.credentialDocuments.findFirst({
      where: eq(credentialDocuments.id, documentId)
    });

    if (!document) {
      throw new Error(`Document not found: ${documentId}`);
    }

    // For My Documents page or identification documents, skip extraction and just update metadata
    if (document.credential_id === null || 
        ['passport', 'state_id', 'military_id'].includes(documentType)) {
      await db.update(credentialDocuments)
        .set({
          metadata: {
            processingStatus: 'completed',
            processingMetadata: {
              ...processingMetadata,
              endTime: new Date().toISOString(),
              documentType: documentType
            }
          },
          updated_at: new Date(),
        })
        .where(eq(credentialDocuments.id, documentId));
      return;
    }

    // Process documents based on type
    let extractedData;
    const mimeType = getMimeType(originalFileName);

    if (documentType === 'driver_lic') {
      extractedData = await processDriverLicense(documentBuffer, mimeType, documentType);
    } else if (documentType === 'cv') {
      extractedData = await processCV(documentBuffer);

      // Generate thumbnail for CV using PDF.co
      if (mimeType === 'application/pdf') {
        try {
          const pdfcoApiKey = process.env.PDFCO_API_KEY;
          if (!pdfcoApiKey) {
            throw new Error("PDF.co API key not configured");
          }

          // Get blob path from document
          const blobPath = document.storage_path || document.blob_path;
          if (!blobPath) {
            throw new Error("Document blob path not found");
          }

          // Generate a SAS URL for PDF.co to access the blob
          const sasUrl = await generateSasUrl(blobPath, {
            permissions: 'read',
            expiresInMinutes: 60
          });

          // Call PDF.co API for thumbnail generation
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

          const convertResult = await convertResponse.json() as any;

          if (convertResult.error) {
            throw new Error(convertResult.message || 'PDF conversion failed');
          }

          // Download the generated PNG
          if (convertResult.urls && convertResult.urls[0]) {
            const thumbnailResponse = await fetch(convertResult.urls[0]);
            if (!thumbnailResponse.ok) {
              throw new Error(`Failed to download thumbnail: ${thumbnailResponse.statusText}`);
            }

            const thumbnailBuffer = await thumbnailResponse.buffer();

            // Upload thumbnail to Azure
            const thumbnailPath = await uploadThumbnail(thumbnailBuffer, blobPath);

            // Update extractedData with thumbnail info
            extractedData = {
              ...extractedData,
              thumbnailInfo: {
                path: thumbnailPath,
                generatedAt: new Date().toISOString()
              }
            };
          }
        } catch (error) {
          console.error('Error generating CV thumbnail:', error);
          // Log error but continue processing
          extractedData = {
            ...extractedData,
            thumbnailError: error instanceof Error ? error.message : String(error)
          };
        }
      }
    } else {
      extractedData = {
        documentType,
        status: 'stored',
        timestamp: new Date().toISOString()
      };
    }

    // Update document record with analysis information
    await db.update(credentialDocuments)
      .set({
        metadata: {
          processingStatus: 'completed',
          extractedData,
          processingMetadata: {
            ...processingMetadata,
            endTime: new Date().toISOString()
          }
        },
        updated_at: new Date(),
      })
      .where(eq(credentialDocuments.id, documentId));

  } catch (error) {
    console.error('Error processing document:', error);

    await db.update(credentialDocuments)
      .set({
        metadata: {
          processingStatus: 'failed',
          error: error instanceof Error ? error.message : String(error),
          processingMetadata: {
            ...processingMetadata,
            endTime: new Date().toISOString()
          }
        },
        updated_at: new Date(),
      })
      .where(eq(credentialDocuments.id, documentId));

    throw error;
  }
}

function getMimeType(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'bmp': 'image/bmp',
    'tiff': 'image/tiff',
    'pdf': 'application/pdf',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  };
  return mimeTypes[extension || ''] || 'application/octet-stream';
}