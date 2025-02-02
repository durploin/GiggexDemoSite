import sharp from 'sharp';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execAsync = promisify(exec);

export async function convertFirstPageToPng(pdfPath: string, outputPath: string) {
  try {
    // Use pdftoppm to convert first page of PDF to PPM format
    const ppmOutput = '/tmp/firstpage';
    await execAsync(`pdftoppm -f 1 -l 1 ${pdfPath} ${ppmOutput}`);
    
    // Find the generated PPM file (pdftoppm adds -1.ppm to the output name)
    const ppmFile = `${ppmOutput}-1.ppm`;
    
    // Convert PPM to PNG using sharp
    await sharp(ppmFile)
      .png()
      .toFile(outputPath);
      
    // Clean up temporary PPM file
    fs.unlinkSync(ppmFile);
    
    return true;
  } catch (error) {
    console.error('Error converting PDF to PNG:', error);
    throw error;
  }
}
