import { Router } from 'express';
import { convertFirstPageToPng } from '../utils/pdfToImage';
import { getBlobAsBase64, uploadDocument } from '../services/azure-storage';

const router = Router();

router.get('/test-pdf-conversion', async (req, res) => {
  try {
    // Get the test PDF from Azure Blob Storage using our working service
    const pdfPath = '3/cv_2025-01-31/170_WJM updated CV.pdf';
    console.log('Fetching PDF from Azure:', pdfPath);

    const { base64: pdfBase64, mimeType } = await getBlobAsBase64(pdfPath);
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');

    // Convert first page to PNG
    console.log('Converting PDF to PNG...');
    const pngBuffer = await convertFirstPageToPng(pdfBuffer);

    // Upload PNG back to Azure using our working service
    const pngPath = pdfPath.replace('.pdf', '_thumb.png');
    console.log('Uploading PNG to Azure:', pngPath);

    await uploadDocument(
      {
        buffer: pngBuffer,
        originalname: 'thumbnail.png',
        mimetype: 'image/png'
      },
      {
        userId: 3,
        documentType: { code: 'cv_thumb' },
        documentId: new Date().getTime().toString()
      }
    );

    res.json({ 
      success: true, 
      message: 'PDF converted and PNG stored in Azure',
      pngPath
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