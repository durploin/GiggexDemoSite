import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';

export async function convertFirstPageToPng(pdfBuffer: Buffer): Promise<Buffer> {
  try {
    // Load the PDF document
    const pdfDoc = await PDFDocument.load(pdfBuffer);

    // Get the first page
    const pages = pdfDoc.getPages();
    if (pages.length === 0) {
      throw new Error('PDF has no pages');
    }

    const firstPage = pages[0];

    // Create a new PDF with just the first page
    const singlePagePdf = await PDFDocument.create();
    const [copiedPage] = await singlePagePdf.copyPages(pdfDoc, [0]);
    singlePagePdf.addPage(copiedPage);

    // Save the single page PDF
    const pdfBytes = await singlePagePdf.save();

    // Convert to PNG using sharp
    const image = await sharp(Buffer.from(pdfBytes), { density: 300 })
      .png()
      .toBuffer();

    return image;
  } catch (error) {
    console.error('Error converting PDF to PNG:', error);
    throw error;
  }
}