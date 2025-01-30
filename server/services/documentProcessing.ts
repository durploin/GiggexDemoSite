import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processCV } from "./CVProcessing";
import { createWorker } from 'tesseract.js';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import sharp from 'sharp';
import { uploadDocument } from './azure-storage';

async function generatePDFThumbnail(pdfBuffer: Buffer): Promise<Buffer> {
  // Load the PDF document
  const pdfDoc = await PDFDocument.load(pdfBuffer);

  // Get the first page
  const pages = pdfDoc.getPages();
  if (pages.length === 0) {
    throw new Error('PDF has no pages');
  }

  // Get the first page
  const firstPage = pages[0];
  const { width, height } = firstPage.getSize();

  // Create a new PDF with just the first page
  const thumbnailDoc = await PDFDocument.create();
  const [copiedPage] = await thumbnailDoc.copyPages(pdfDoc, [0]);
  thumbnailDoc.addPage(copiedPage);

  // Save the single-page PDF
  const thumbnailPdfBytes = await thumbnailDoc.save();

  // Convert PDF to PNG using Sharp with higher DPI
  const pngBuffer = await sharp(thumbnailPdfBytes, {
    density: 300 // Higher DPI for better quality
  })
    .resize(800, Math.round(height * (800 / width))) // Maintain aspect ratio
    .png()
    .toBuffer();

  return pngBuffer;
}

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

    // Generate thumbnail for PDFs
    if (mimeType === 'application/pdf') {
      try {
        console.log('Generating thumbnail for PDF document:', originalFileName);
        const thumbnailBuffer = await generatePDFThumbnail(documentBuffer);
        const thumbnailFileName = originalFileName.replace('.pdf', '_thumb.png');
        console.log('Generated thumbnail, uploading:', thumbnailFileName);

        // Upload the thumbnail using the same path structure but with _thumb.png suffix
        await uploadDocument(
          { 
            buffer: thumbnailBuffer, 
            originalname: thumbnailFileName,
            mimetype: 'image/png'
          },
          {
            userId: document.uploaded_by,
            documentType: { code: documentType },
            documentId: documentId.toString()
          }
        );

        console.log('Thumbnail uploaded successfully');
      } catch (error) {
        console.error('Error generating thumbnail:', error);
        // Continue processing even if thumbnail generation fails
      }
    }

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