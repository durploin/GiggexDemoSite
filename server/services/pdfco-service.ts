import fetch from 'node-fetch';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { pipeline } from 'stream';
import { BlobServiceClient } from '@azure/storage-blob';
import { v4 as uuidv4 } from 'uuid';
import { generateSasUrl } from './azure-storage';

// Convert a stream.pipeline into a Promise-based function
const streamPipeline = promisify(pipeline);

// PDF.co API configuration
const PDFCO_API_BASE_URL = 'https://api.pdf.co/v1';
const PDFCO_API_KEY = process.env.PDFCO_API_KEY;

/**
 * Generate a thumbnail for a PDF document using PDF.co API
 * 
 * @param blobPath - The path to the PDF in Azure Blob Storage
 * @param userId - The user ID 
 * @param documentId - The document ID
 * @returns The path to the generated thumbnail in Azure Blob Storage
 */
export async function generatePdfThumbnail(
  blobPath: string,
  userId: number,
  documentId: number
): Promise<string | null> {
  try {
    console.log(`Generating thumbnail for PDF: ${blobPath} for document ${documentId}`);
    
    // Step 1: Get a temporary SAS URL for the PDF to provide to PDF.co
    let pdfUrl: string;
    try {
      pdfUrl = await generateSasUrl(blobPath, {
        permissions: 'read',
        expiresInMinutes: 60
      });
      
      console.log('Generated SAS URL for PDF');
    } catch (error) {
      console.error('Error generating SAS URL:', error);
      return null;
    }
    
    // Step 2: Call PDF.co API to render the first page as an image
    const pdfcoResponse = await fetch(`${PDFCO_API_BASE_URL}/pdf/convert/to/jpg`, {
      method: 'POST',
      headers: {
        'x-api-key': PDFCO_API_KEY!,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url: pdfUrl,
        pages: '1', // Only first page
        async: 'false', // String format as required by PDF.co API
        // Simple parameters based on PDF.co API requirements
        resolution: '150', // String format as required by PDF.co API
        inline: 'false' // String format as required by PDF.co API
      })
    });
    
    if (!pdfcoResponse.ok) {
      const errorText = await pdfcoResponse.text();
      console.error(`PDF.co API error: ${pdfcoResponse.status} - ${errorText}`);
      console.error('Request details:', {
        url: pdfUrl,
        apiEndpoint: `${PDFCO_API_BASE_URL}/pdf/convert/to/jpg`
      });
      return null;
    }
    
    const result = await pdfcoResponse.json() as { 
      error: boolean, 
      urls?: string[], 
      error_message?: string 
    };
    
    if (result.error || !result.urls?.[0]) {
      console.error(`PDF.co processing error: ${result.error_message || 'Unknown error'}`);
      console.error('Result object:', JSON.stringify(result));
      return null;
    }
    
    const thumbnailUrl = result.urls[0];
    
    // Step 3: Download the generated thumbnail
    const tempFilePath = path.join('/tmp', `${uuidv4()}.jpg`);
    const imageResponse = await fetch(thumbnailUrl);
    
    if (!imageResponse.ok) {
      console.error(`Failed to download thumbnail from PDF.co: ${imageResponse.status}`);
      return null;
    }
    
    if (!imageResponse.body) {
      console.error('No response body received from PDF.co');
      return null;
    }
    
    // Save the image to a temp file
    await streamPipeline(imageResponse.body, fs.createWriteStream(tempFilePath));
    
    // Step 4: Upload the thumbnail to Azure Blob Storage
    const thumbnailPath = `${userId}/thumbnails/${documentId}_thumbnail.jpg`;
    
    const blobServiceClient = BlobServiceClient.fromConnectionString(
      process.env.AZURE_STORAGE_CONNECTION_STRING!
    );
    
    const containerClient = blobServiceClient.getContainerClient('credential-documents');
    await containerClient.createIfNotExists();
    
    const blockBlobClient = containerClient.getBlockBlobClient(thumbnailPath);
    await blockBlobClient.uploadFile(tempFilePath);
    
    // Step 5: Clean up the temp file
    fs.unlinkSync(tempFilePath);
    
    console.log(`Successfully created thumbnail: ${thumbnailPath}`);
    return thumbnailPath;
  } catch (error) {
    console.error('Error generating PDF thumbnail:', error);
    // Log more context about what stage failed
    if (error instanceof Error) {
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
    }
    return null;
  }
}