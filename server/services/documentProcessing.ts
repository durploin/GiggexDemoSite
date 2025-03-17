import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processPassport } from "./passportProcessing";
import { processStateId } from "./stateIdProcessing";
import { processMilitaryId } from "./militaryIdProcessing";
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

    // Process based on document type
    let extractedData;
    const mimeType = getMimeType(originalFileName);
    console.log(`Processing document type: ${documentType}, MIME type: ${mimeType}`);

    // Handle different types of identification documents
    switch(documentType) {
      case 'driver_lic':
        extractedData = await processDriverLicense(documentBuffer, mimeType, documentType);
        console.log('Driver\'s license data extracted:', extractedData);
        break;
      case 'passport':
        const passportData = await processPassport(documentBuffer, mimeType, documentType);
        extractedData = {
          ...passportData,
          documentType: 'passport'
        };
        console.log('Passport data extracted:', extractedData);
        break;
      case 'state_id':
        extractedData = await processStateId(documentBuffer, mimeType, documentType);
        console.log('State ID data extracted:', extractedData);
        break;
      case 'military_id':
        extractedData = await processMilitaryId(documentBuffer, mimeType, documentType);
        console.log('Military ID data extracted:', extractedData);
        break;
      case 'cv':
        extractedData = await processCV(documentBuffer);
        console.log('CV data extracted:', extractedData);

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
        break;
      default:
        extractedData = {
          documentType,
          status: 'stored',
          timestamp: new Date().toISOString()
        };
        console.log('Default document processing:', extractedData);
    }

    // Update document record with analysis information
    console.log('Updating document record with metadata:', {
      processingStatus: 'completed',
      extractedData,
      processingMetadata: {
        ...processingMetadata,
        endTime: new Date().toISOString()
      }
    });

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