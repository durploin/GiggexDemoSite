import { Router } from 'express';
import { convertFirstPageToPng } from '../utils/pdfToImage';
import { getBlobAsBase64 } from '../services/azure-storage';

const router = Router();

router.get('/test-pdf-conversion', async (req, res) => {
  try {
    // Get the test PDF from Azure Blob Storage
    const { base64: pdfBase64 } = await getBlobAsBase64('3/cv_2025-01-31/170_WJM updated CV.pdf');
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');

    // Convert first page to PNG
    const pngBuffer = await convertFirstPageToPng(pdfBuffer);

    // Send the PNG image
    res.set('Content-Type', 'image/png');
    res.send(pngBuffer);
  } catch (error) {
    console.error('Test conversion error:', error);
    res.status(500).json({ error: 'Failed to convert PDF' });
  }
});

export default router;