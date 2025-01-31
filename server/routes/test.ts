import { Router } from 'express';
import { convertFirstPageToPng } from '../utils/pdfToImage';
import { getBlobAsBase64, uploadDocument } from '../services/azure-storage';

const router = Router();

router.post('/convert-pdf', async (req, res) => {
  try {
    // Get the test PDF from Azure Blob Storage
    const pdfPath = '3/cv_2025-01-31/170_WJM updated CV.pdf';
    console.log('Fetching PDF from Azure:', pdfPath);

    const { base64: pdfBase64, mimeType } = await getBlobAsBase64(pdfPath);
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');

    // Convert first page to PNG
    console.log('Converting PDF to PNG...');
    const pngBuffer = await convertFirstPageToPng(pdfBuffer);

    // Generate a unique identifier for the thumbnail
    const timestamp = new Date().getTime();
    const pngPath = `3/cv_2025-01-31/${timestamp}_thumbnail.png`;

    console.log('Uploading PNG to Azure:', pngPath);
    const uploadResult = await uploadDocument(
      {
        buffer: pngBuffer,
        originalname: 'thumbnail.png',
        mimetype: 'image/png'
      },
      {
        userId: 3,
        documentType: { code: 'cv_thumb' },
        documentId: timestamp.toString()
      }
    );

    res.json({ 
      success: true, 
      message: 'PDF converted and PNG stored in Azure',
      pngPath,
      uploadResult
    });

  } catch (error) {
    console.error('Error in PDF conversion test:', error);
    res.status(500).json({ 
      error: "Failed to convert PDF",
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;