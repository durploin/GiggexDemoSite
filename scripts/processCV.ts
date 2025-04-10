import { db } from "../db";
import { credentialDocuments } from "../db/schema";
import { eq } from "drizzle-orm";
import { processCV } from "../server/services/CVProcessing";
import { generateSasUrl } from "../server/services/azure-storage";
import fetch from 'node-fetch';

// Document ID to process
const documentId = 323;

async function reprocessCV() {
  try {
    console.log(`Starting CV reprocessing for document ${documentId}`);
    
    // Get the document from database
    const document = await db.query.credentialDocuments.findFirst({
      where: eq(credentialDocuments.id, documentId)
    });
    
    if (!document) {
      console.error(`Document ${documentId} not found`);
      return;
    }
    
    console.log(`Found document: ${document.file_name}`);
    
    // Get the SAS URL to download the file
    const blobPath = document.blob_path || document.storage_path;
    if (!blobPath) {
      console.error('Document blob path not found');
      return;
    }
    
    console.log(`Using blob path: ${blobPath}`);
    
    // Generate SAS URL
    const sasUrl = await generateSasUrl(blobPath, {
      permissions: 'read',
      expiresInMinutes: 60
    });
    
    console.log(`Generated SAS URL`);
    
    // Download the file
    const fileResponse = await fetch(sasUrl);
    if (!fileResponse.ok) {
      console.error(`Failed to download file: ${fileResponse.status} ${fileResponse.statusText}`);
      return;
    }
    
    // Get the buffer
    const fileBuffer = await fileResponse.buffer();
    console.log(`Downloaded file, size: ${fileBuffer.length} bytes`);
    
    // Process the CV
    const extractedData = await processCV(fileBuffer);
    console.log('CV data extracted successfully');
    
    // Save the extracted data back to the document
    await db.update(credentialDocuments)
      .set({
        metadata: {
          ...document.metadata,
          processingStatus: 'completed',
          extractedData: extractedData
        },
        updated_at: new Date()
      })
      .where(eq(credentialDocuments.id, documentId));
    
    console.log('Document updated with extracted data');
    
  } catch (error) {
    console.error('Error processing CV:', error);
  } finally {
    process.exit();
  }
}

reprocessCV();