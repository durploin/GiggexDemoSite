import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processCV } from "./CVProcessing";
import { createWorker } from 'tesseract.js';
import { PDFDocument, rgb } from 'pdf-lib';
import sharp from 'sharp';
import { uploadDocument } from './azure-storage';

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

    let extractedData;
    const mimeType = getMimeType(originalFileName);

    if (documentType === 'driver_lic') {
      extractedData = await processDriverLicense(documentBuffer, mimeType, documentType);
    } else if (documentType === 'cv') {
      // For CV documents, generate thumbnail before processing
      if (mimeType === 'application/pdf') {
        try {
          console.log('Starting thumbnail generation for CV document:', documentId);

          // Load the PDF document
          const pdfDoc = await PDFDocument.load(documentBuffer);
          const pages = pdfDoc.getPages();

          if (pages.length > 0) {
            console.log('PDF loaded successfully, pages found:', pages.length);
            const firstPage = pages[0];
            const { width, height } = firstPage.getSize();
            console.log('First page dimensions:', { width, height });

            // Create a new PDF with just the first page
            const singlePagePdf = await PDFDocument.create();
            const [copiedPage] = await singlePagePdf.copyPages(pdfDoc, [0]);
            singlePagePdf.addPage(copiedPage);

            // Convert to PNG format
            console.log('Converting PDF page to PNG...');
            const pngBytes = await singlePagePdf.saveAsBase64();
            console.log('PNG base64 data length:', pngBytes.length);

            // Convert base64 to buffer
            const pngBuffer = Buffer.from(pngBytes, 'base64');
            console.log('PNG buffer size:', pngBuffer.length);

            console.log('Processing with Sharp...');
            // Generate thumbnail using sharp
            const thumbnailBuffer = await sharp(pngBuffer, {
              density: 300  // Increase DPI for better quality
            })
              .resize(800, 1132, { // A4 proportion
                fit: 'contain',
                background: { r: 255, g: 255, b: 255, alpha: 1 }
              })
              .png()
              .toBuffer();

            console.log('Thumbnail generated, size:', thumbnailBuffer.length);

            // Construct thumbnail path based on original document path
            const storagePath = document.storage_path || document.blob_path;
            if (storagePath) {
              const thumbnailPath = storagePath.replace('.pdf', '_thumb.png');
              console.log('Uploading thumbnail to:', thumbnailPath);

              // Upload thumbnail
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

              console.log('Thumbnail uploaded successfully');
            }
          }
        } catch (error) {
          console.error('Error generating CV thumbnail:', error);
          // Log full error details for debugging
          if (error instanceof Error) {
            console.error('Error stack:', error.stack);
          }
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