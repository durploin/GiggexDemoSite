import { Router } from 'express';
import { convertFirstPageToPng } from '../utils/pdfToImage';
import * as fs from 'fs/promises';
import * as path from 'path';

const router = Router();

router.post('/convert-pdf', async (req, res) => {
  try {
    const pdfPath = path.join(process.cwd(), 'attached_assets', '2015_Villamater_CV.PDF');
    console.log('Reading local PDF file:', pdfPath);

    // Read the PDF file
    const pdfBuffer = await fs.readFile(pdfPath);

    console.log('Converting PDF to PNG...');
    const pngBuffer = await convertFirstPageToPng(pdfBuffer);

    res.json({ 
      success: true, 
      message: 'PDF converted to PNG successfully',
      pngSize: pngBuffer.length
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