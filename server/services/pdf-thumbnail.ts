import sharp from 'sharp';
import { getBlobAsBase64 } from './azure-storage';

export async function generatePdfThumbnail(blobPath: string): Promise<Buffer> {
  try {
    console.log('Generating thumbnail for PDF:', blobPath);
    
    // Get the PDF file from Azure Blob Storage
    const { base64: pdfBase64 } = await getBlobAsBase64(blobPath);
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');
    
    // Convert first page to PNG using sharp
    const pngBuffer = await sharp(pdfBuffer, { 
      pages: 1  // Only process first page
    })
    .resize(200, 300, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    })
    .toFormat('png')
    .toBuffer();

    return pngBuffer;
  } catch (error) {
    console.error('Error generating PDF thumbnail:', error);
    throw new Error(`Failed to generate thumbnail: ${error instanceof Error ? error.message : String(error)}`);
  }
}
