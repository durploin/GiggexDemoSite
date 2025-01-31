import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';

export async function convertFirstPageToPng(pdfBuffer: Buffer): Promise<Buffer> {
  try {
    // Load the PDF document
    const pdfDoc = await PDFDocument.load(pdfBuffer);

    // Get the first page
    const page = pdfDoc.getPages()[0];

    // Create a new PDF with just the first page
    const singlePagePdf = await PDFDocument.create();
    const [copiedPage] = await singlePagePdf.copyPages(pdfDoc, [0]);
    singlePagePdf.addPage(copiedPage);

    // Convert to PNG using sharp
    const pdfBytes = await singlePagePdf.save();
    const image = await sharp(Buffer.from(pdfBytes))
      .resize(800, undefined, { // Width of 800px, maintain aspect ratio
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .png()
      .toBuffer();

    return image;
  } catch (error) {
    console.error('Error converting PDF to PNG:', error);
    throw error;
  }
}