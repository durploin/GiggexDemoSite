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
    const singlePagePdfBytes = await singlePagePdf.save();

    // Convert to PNG using sharp with PDF input
    const image = await sharp(singlePagePdfBytes, { density: 300 })
      .resize(800, undefined, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .toFormat('png')
      .toBuffer();

    return image;
  } catch (error) {
    console.error('Error converting PDF to PNG:', error);
    throw error;
  }
}