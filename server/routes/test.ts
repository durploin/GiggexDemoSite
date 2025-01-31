import { Router } from 'express';
import { convertFirstPageToPng } from '../utils/pdfToImage';
import { downloadBlob as downloadFromBlobStorage } from '../services/azure';

const router = Router();

router.get('/test-pdf-conversion', async (req, res) => {
  try {
    // Download the test PDF from Azure Blob Storage
    const pdfBuffer = await downloadFromBlobStorage('3/cv_2025-01-31/170_WJM updated CV.pdf');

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