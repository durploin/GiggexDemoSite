import { uploadDocument } from "./azure-storage";
import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processCV } from "./CVProcessing";
import { parseAddress, type ParsedAddress, parseName, type ParsedName } from "./addressParser";

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string, documentType: string): Promise<void> {
  const processingMetadata = {
    startTime: new Date().toISOString(),
    status: 'processing' as const
  };

  try {
    // Upload to blob storage
    const uploadResult = await uploadDocument(
      {
        buffer: documentBuffer,
        originalname: originalFileName,
        mimetype: getMimeType(originalFileName),
      },
      {
        userId: documentId,
        credentialId: documentId,
        documentId: documentId.toString()
      }
    );

    let extractedData;

    if (documentType === 'drivers_license') {
      // Process driver's license
      const driverLicenseData = await processDriverLicense(documentBuffer);
      if (!driverLicenseData) {
        throw new Error('Failed to process driver license data');
      }

      // Parse name if available
      let parsedName: ParsedName | undefined;
      if (driverLicenseData.firstName) {
        parsedName = parseName(driverLicenseData.firstName);
        console.log('Successfully parsed name:', parsedName);
      }

      // Parse address if available
      let parsedAddress: ParsedAddress | undefined;
      if (driverLicenseData.address) {
        try {
          parsedAddress = await parseAddress(driverLicenseData.address);
          console.log('Successfully parsed address:', parsedAddress);
        } catch (error) {
          console.error('Error parsing address:', error);
        }
      }

      extractedData = {
        firstName: driverLicenseData.firstName || '',
        middleName: driverLicenseData.middleName || '',
        lastName: driverLicenseData.lastName || '',
        dateOfBirth: driverLicenseData.dateOfBirth || '',
        documentNumber: driverLicenseData.documentNumber || '',
        ...(parsedAddress && {
          streetAddress: parsedAddress.streetAddress,
          city: parsedAddress.city,
          state: parsedAddress.state,
          zipCode: parsedAddress.zipCode
        })
      };
    } else if (documentType === 'cv') {
      // Process CV
      const cvData = await processCV(documentBuffer);
      if (!cvData) {
        throw new Error('Failed to process CV data');
      }
      extractedData = cvData;
    } else {
      throw new Error(`Unsupported document type: ${documentType}`);
    }

    // Update document record with analysis information
    await db.update(credentialDocuments)
      .set({
        storage_path: uploadResult.blobPath,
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
    'pdf': 'application/pdf',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'bmp': 'image/bmp',
    'tiff': 'image/tiff'
  };
  return mimeTypes[extension || ''] || 'application/octet-stream';
}

export interface DocumentProcessingResult {
  documentId: number;
  status: 'completed' | 'failed' | 'processing';
  extractedData?: any;
  error?: string;
  processingMetadata?: {
    startTime: string;
    endTime?: string;
  };
}

export async function getDocumentProcessingStatus(documentId: number): Promise<DocumentProcessingResult> {
  const document = await db.query.credentialDocuments.findFirst({
    where: eq(credentialDocuments.id, documentId),
  });

  if (!document) {
    throw new Error(`Document not found: ${documentId}`);
  }

  const metadata = document.metadata as any;

  return {
    documentId,
    status: metadata?.processingStatus || 'failed',
    extractedData: metadata?.extractedData,
    error: metadata?.error,
    processingMetadata: metadata?.processingMetadata
  };
}