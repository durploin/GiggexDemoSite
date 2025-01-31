import { spawn } from 'child_process';
import sharp from 'sharp';
import { promises as fs } from 'fs';
import path from 'path';

export async function convertFirstPageToPng(pdfBuffer: Buffer): Promise<Buffer> {
  try {
    // Create temp directory
    const tmpDir = '/tmp/pdf-conversion';
    await fs.mkdir(tmpDir, { recursive: true });

    // Save PDF buffer to temp file
    const tmpPdfPath = path.join(tmpDir, 'input.pdf');
    const tmpPngPath = path.join(tmpDir, 'output.png');
    await fs.writeFile(tmpPdfPath, pdfBuffer);

    // Use ghostscript to convert first page of PDF to PNG
    await new Promise<void>((resolve, reject) => {
      const gs = spawn('gs', [
        '-sDEVICE=png16m',
        '-dFirstPage=1',
        '-dLastPage=1',
        '-dNOPAUSE',
        '-dBATCH',
        '-r150',
        `-sOutputFile=${tmpPngPath}`,
        tmpPdfPath
      ]);

      gs.on('error', reject);
      gs.on('close', code => {
        if (code === 0) resolve();
        else reject(new Error(`Ghostscript failed with code ${code}`));
      });
    });

    // Read the PNG file
    const pngBuffer = await fs.readFile(tmpPngPath);

    // Clean up temp files
    await fs.unlink(tmpPdfPath);
    await fs.unlink(tmpPngPath);

    return pngBuffer;
  } catch (error) {
    console.error('Error converting PDF to PNG:', error);
    throw error;
  }
}