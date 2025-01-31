import { generatePdfThumbnail } from './pdf-thumbnail';
import { uploadDocument } from './azure-storage';
import fs from 'fs/promises';

async function testPdfThumbnail() {
  try {
    const testPdfPath = '3/cv_2025-01-31/170_WJM updated CV.pdf';
    console.log('Testing PDF thumbnail generation with:', testPdfPath);
    
    // Generate thumbnail
    const thumbnailBuffer = await generatePdfThumbnail(testPdfPath);
    
    // Save locally for verification
    await fs.writeFile('test-thumbnail.png', thumbnailBuffer);
    console.log('Thumbnail generated and saved as test-thumbnail.png');
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testPdfThumbnail();
