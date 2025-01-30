import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processCV } from "./CVProcessing";
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js';
import { Canvas, createCanvas, ImageData } from 'canvas';
import { uploadDocument } from './azure-storage';
import path from 'path';

// Configure pdf.js for Node environment
const PDFJS = pdfjsLib;
PDFJS.GlobalWorkerOptions.workerSrc = path.resolve(process.cwd(), 'node_modules/pdfjs-dist/legacy/build/pdf.worker.js');

// Create a NodeCanvasFactory implementation
class NodeCanvasFactory {
  create(width: number, height: number) {
    const canvas = createCanvas(width, height);
    const context = canvas.getContext('2d');
    return {
      canvas: canvas,
      context: context,
    };
  }

  reset(canvasAndContext: any, width: number, height: number) {
    canvasAndContext.canvas.width = width;
    canvasAndContext.canvas.height = height;
  }

  destroy(canvasAndContext: any) {
    // Destroy not needed in Node
  }
}

async function generatePDFThumbnail(pdfBuffer: Buffer): Promise<Buffer> {
  try {
    // Load the PDF document
    const loadingTask = PDFJS.getDocument({ data: pdfBuffer });
    const pdfDocument = await loadingTask.promise;

    // Get the first page
    const page = await pdfDocument.getPage(1);

    // Set desired width and calculate height to maintain aspect ratio
    const desiredWidth = 800;
    const viewport = page.getViewport({ scale: 1.0 });
    const scale = desiredWidth / viewport.width;
    const scaledViewport = page.getViewport({ scale });

    // Create a canvas using the NodeCanvasFactory
    const canvasFactory = new NodeCanvasFactory();
    const canvasAndContext = canvasFactory.create(
      scaledViewport.width,
      scaledViewport.height
    );

    // Prepare render context
    const renderContext = {
      canvasContext: canvasAndContext.context,
      viewport: scaledViewport,
      canvasFactory: canvasFactory
    };

    // Render PDF page to canvas
    await page.render(renderContext).promise;

    // Convert canvas to PNG buffer
    return canvasAndContext.canvas.toBuffer('image/png');
  } catch (error) {
    console.error('Error in generatePDFThumbnail:', error);
    throw error;
  }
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