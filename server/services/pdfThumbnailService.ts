import * as pdfjsLib from 'pdfjs-dist';
import { createCanvas } from 'canvas';
import { uploadThumbnail } from './azure-storage';
import path from 'path';
import fs from 'fs';

// Configure pdf.js for Node.js environment
const pdfjs = require('pdfjs-dist');

// In Node.js environments, we need to handle the worker differently
if (typeof window === 'undefined') {
  // Use a simple in-memory worker implementation
  const pdfjsWorker = require('pdfjs-dist/build/pdf.worker.min.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

/**
 * Generates a thumbnail from the first page of a PDF
 * @param pdfBuffer The PDF file as a buffer
 * @param userId The user ID for organizing the thumbnails
 * @param documentId The document ID
 * @returns The path to the thumbnail if successful, null otherwise
 */
export async function generatePdfThumbnail(
  pdfBuffer: Buffer,
  userId: number,
  documentId: number
): Promise<string | null> {
  try {
    console.log(`Generating thumbnail for PDF document ${documentId} for user ${userId}`);
    
    // Write buffer to a temporary file for pdf.js to read
    const tempFilePath = path.join(process.cwd(), 'temp_pdf_' + Date.now() + '.pdf');
    fs.writeFileSync(tempFilePath, pdfBuffer);
    
    try {
      // Load the PDF document from file (more reliable than buffer in Node.js)
      const loadingTask = pdfjs.getDocument(tempFilePath);
      const pdf = await loadingTask.promise;
      
      // Get the first page
      const page = await pdf.getPage(1);
      
      // Set the desired thumbnail dimensions
      const viewport = page.getViewport({ scale: 1.0 });
      const scale = Math.min(400 / viewport.width, 500 / viewport.height);
      const scaledViewport = page.getViewport({ scale });
      
      // Create a canvas for rendering
      const canvas = createCanvas(scaledViewport.width, scaledViewport.height);
      const context = canvas.getContext('2d');
      
      // Render the PDF page to the canvas
      await page.render({
        canvasContext: context as any, // Type casting for Node.js compatibility
        viewport: scaledViewport
      }).promise;
      
      // Convert the canvas to a buffer (PNG format)
      const imageBuffer = canvas.toBuffer('image/png');
      
      // Upload the thumbnail to Azure Blob Storage
      const thumbnailPath = `${userId}/thumbnails/${documentId}_thumbnail.png`;
      await uploadThumbnail(thumbnailPath, imageBuffer);
      
      console.log(`Successfully generated and uploaded thumbnail for document ${documentId}`);
      return thumbnailPath;
    } finally {
      // Clean up the temporary file
      if (fs.existsSync(tempFilePath)) {
        fs.unlinkSync(tempFilePath);
      }
    }
  } catch (error) {
    console.error('Error generating PDF thumbnail:', error);
    return null;
  }
}