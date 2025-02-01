
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import { Canvas } from 'canvas';
import * as path from 'path';

// Configure PDF.js worker
GlobalWorkerOptions.workerSrc = path.resolve(__dirname, '../node_modules/pdfjs-dist/build/pdf.worker.js');

export async function convertFirstPageToPng(pdfPath: string, outputPath: string): Promise<boolean> {
  try {
    // Load the PDF document
    const pdfData = new Uint8Array(await require('fs').promises.readFile(pdfPath));
    const pdfDoc = await getDocument({ data: pdfData }).promise;
    
    // Get the first page
    const page = await pdfDoc.getPage(1);
    const viewport = page.getViewport({ scale: 1.5 });
    
    // Create canvas
    const canvas = new Canvas(viewport.width, viewport.height);
    const context = canvas.getContext('2d');
    
    // Prepare canvas for PDF rendering
    const renderContext = {
      canvasContext: context,
      viewport: viewport
    };

    // Render PDF page to canvas
    await page.render(renderContext).promise;
    
    // Save canvas as PNG
    const buffer = canvas.toBuffer('image/png');
    await require('fs').promises.writeFile(outputPath, buffer);
    
    return true;
  } catch (error) {
    console.error('Error converting PDF to PNG:', error);
    throw error;
  }
}
