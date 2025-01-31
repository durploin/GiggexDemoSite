import { Router } from 'express';
import { convertFirstPageToPng } from '../utils/pdfToImage';
import { getBlobAsBase64, uploadDocument } from '../services/azure-storage';

const router = Router();

// Add a simple endpoint to check if a file exists
router.get('/check-file/:path(*)', async (req, res) => {
  try {
    const { path } = req.params;
    console.log('Checking if file exists:', path);
    const { base64 } = await getBlobAsBase64(path);
    res.json({ exists: true, path });
  } catch (error) {
    console.error('Error checking file:', error);
    res.json({ 
      exists: false, 
      path: req.params.path,
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

// Keep existing endpoint
router.post('/convert-pdf', async (req, res) => {
  try {
    const pdfPath = '3/cv_2025-01-31/170_WJM updated CV.pdf';
    const pngPath = pdfPath.replace('.pdf', '_thumb.png');
    console.log('Fetching PDF from Azure:', pdfPath);

    // First get the PDF and convert it
    const { base64: pdfBase64, mimeType } = await getBlobAsBase64(pdfPath);
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');

    console.log('Converting PDF to PNG...');
    const pngBuffer = await convertFirstPageToPng(pdfBuffer);

    console.log('Uploading PNG to Azure:', pngPath);

    // Upload PNG back to Azure
    const uploadResult = await uploadDocument(
      {
        buffer: pngBuffer,
        originalname: 'thumbnail.png',
        mimetype: 'image/png'
      },
      {
        userId: 3,
        documentType: { code: 'cv_thumb' },
        documentId: pngPath.split('/').pop()?.split('_')[0] || 'thumb'
      }
    );

    // Verify the PNG exists by trying to read it back
    try {
      const { base64: verifyPngBase64 } = await getBlobAsBase64(pngPath);
      console.log('Successfully verified PNG exists in Azure');

      res.json({ 
        success: true, 
        message: 'PDF converted and PNG verified in Azure',
        pngPath,
        uploadResult,
        verified: true
      });
    } catch (verifyError) {
      console.error('Error verifying PNG exists:', verifyError);
      res.json({
        success: true,
        message: 'PDF converted but PNG verification failed',
        pngPath,
        uploadResult,
        verified: false,
        verifyError: verifyError instanceof Error ? verifyError.message : String(verifyError)
      });
    }

  } catch (error) {
    console.error('Error in PDF conversion test:', error);
    res.status(500).json({ 
      error: "Failed to convert PDF",
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;