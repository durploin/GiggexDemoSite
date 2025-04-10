import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processPassport } from "./passportProcessing";
import { processStateId } from "./stateIdProcessing";
import { processMilitaryId } from "./militaryIdProcessing";
import { processCV } from "./CVProcessing";
import { uploadDocument, uploadThumbnail, generateSasUrl } from './azure-storage';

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
        extractedData = await processPassport(documentBuffer, mimeType, documentType);
        console.log('Raw passport data:', extractedData);
        // Ensure metadata structure matches driver's license
        extractedData = {
          ...extractedData,
          processingStatus: 'completed',
          documentType: 'passport'
        };
        console.log('Final passport data structure:', extractedData);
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
        // Get the CV data from OpenAI's GPT
        const gptResponse = await processCV(documentBuffer);
        console.log('CV data extracted (length):', gptResponse?.length || 0);
        
        // For CV documents, the extracted data is the GPT response text
        // Store it directly in extractedData, not in a nested structure
        extractedData = gptResponse;
        break;
      default:
        extractedData = {
          documentType,
          status: 'stored',
          timestamp: new Date().toISOString()
        };
        console.log('Default document processing:', extractedData);
    }

    // Get the current document to preserve existing metadata
    const currentDocument = await db.query.credentialDocuments.findFirst({
      where: eq(credentialDocuments.id, documentId)
    });

    if (!currentDocument) {
      throw new Error(`Document not found with ID: ${documentId}`);
    }

    // Prepare the updated metadata while preserving existing fields
    const updatedMetadata = {
      ...currentDocument.metadata,
      processingStatus: 'completed',
      extractedData,
      processingMetadata: {
        ...processingMetadata,
        endTime: new Date().toISOString()
      }
    };

    console.log('Updating document record with metadata:', updatedMetadata);

    // Update the document with the preserved and new metadata
    await db.update(credentialDocuments)
      .set({
        metadata: updatedMetadata,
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