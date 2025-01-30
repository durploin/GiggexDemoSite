import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processCV } from "./CVProcessing";
import { createWorker } from 'tesseract.js';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { uploadDocument } from './azure-storage';

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string, documentType: string): Promise<void> {
  const processingMetadata = {
    startTime: new Date().toISOString(),
    status: 'processing' as const
  };

  try {
    let extractedData;
    const mimeType = getMimeType(originalFileName);

    if (documentType === 'driver_lic') {
      extractedData = await processDriverLicense(documentBuffer, mimeType, documentType);
    } else if (documentType === 'cv') {
      // For CV documents, generate thumbnail before processing
      if (mimeType === 'application/pdf') {
        try {
          // Load the PDF document
          const pdfDoc = await PDFDocument.load(documentBuffer);

          // Get the first page
          const pages = pdfDoc.getPages();
          if (pages.length > 0) {
            const firstPage = pages[0];
            const { width, height } = firstPage.getSize();

            // Convert first page to PNG
            const pngBytes = await pdfDoc.saveAsBase64({ includeRange: [0, 1] });
            const pngBuffer = Buffer.from(pngBytes, 'base64');

            // Generate thumbnail using sharp
            const thumbnailBuffer = await sharp(pngBuffer)
              .resize(800, 1132, { // A4 proportion
                fit: 'contain',
                background: { r: 255, g: 255, b: 255, alpha: 1 }
              })
              .toFormat('png')
              .toBuffer();

            // Upload thumbnail
            const thumbnailPath = document.storage_path?.replace('.pdf', '_thumb.png');
            if (thumbnailPath) {
              await uploadDocument(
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
                  documentId: documentId.toString()
                }
              );
            }
          }
        } catch (error) {
          console.error('Error generating CV thumbnail:', error);
          // Continue processing even if thumbnail generation fails
        }
      }

      extractedData = await processCV(documentBuffer);
    } else {
      throw new Error(`Unsupported document type: ${documentType}`);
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