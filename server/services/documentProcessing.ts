import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processCV } from "./CVProcessing";
import { uploadDocument } from './azure-storage';

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string, documentType: string, thumbnailBuffer?: Buffer): Promise<void> {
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

    let extractedData;
    const mimeType = getMimeType(originalFileName);

    // Upload the main document first to get its path
    const uploadResult = await uploadDocument(
      {
        buffer: documentBuffer,
        originalname: originalFileName,
        mimetype: mimeType
      },
      {
        userId: document.uploaded_by,
        documentType: {
          code: documentType
        },
        documentId: documentId.toString()
      }
    );

    // Upload thumbnail if provided (for PDFs)
    let thumbnailUrl: string | undefined;
    if (thumbnailBuffer) {
      try {
        // Use the same path structure as the main document but with _thumb.png suffix
        const thumbnailResult = await uploadDocument(
          {
            buffer: thumbnailBuffer,
            originalname: originalFileName.replace('.pdf', '_thumb.png'),
            mimetype: 'image/png'
          },
          {
            userId: document.uploaded_by,
            documentType: {
              code: documentType
            },
            documentId: `${documentId}_thumb`
          }
        );
        thumbnailUrl = thumbnailResult.file_url;
      } catch (error) {
        console.error('Failed to upload thumbnail:', error);
        // Continue processing even if thumbnail upload fails
      }
    }

    // Process document based on type
    if (documentType === 'driver_lic') {
      extractedData = await processDriverLicense(documentBuffer, mimeType, documentType);
    } else if (documentType === 'cv') {
      extractedData = await processCV(documentBuffer);
    } else {
      throw new Error(`Unsupported document type: ${documentType}`);
    }

    // Update document record with analysis information
    await db.update(credentialDocuments)
      .set({
        file_url: uploadResult.file_url,
        storage_path: uploadResult.blobPath,
        metadata: {
          processingStatus: 'completed',
          extractedData,
          thumbnailUrl,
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
    'tiff': 'image/tiff',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  };
  return mimeTypes[extension || ''] || 'application/octet-stream';
}