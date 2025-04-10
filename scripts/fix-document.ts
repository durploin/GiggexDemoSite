import { db } from "../db";
import { credentialDocuments } from "../db/schema";
import { eq } from "drizzle-orm";
import { processDocument } from "../server/services/documentProcessing";
import { generateSasUrl } from "../server/services/azure-storage";
import fetch from 'node-fetch';

// Document ID to process
const documentId = 323;

async function reprocessDocument() {
  try {
    console.log(`Starting document reprocessing for document ${documentId}`);
    
    // Get the document from database
    const document = await db.query.credentialDocuments.findFirst({
      where: eq(credentialDocuments.id, documentId)
    });
    
    if (!document) {
      console.error(`Document ${documentId} not found`);
      return;
    }
    
    console.log(`Found document: ${document.file_name}, type: ${document.document_type}`);
    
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
    const fileBuffer = await fileResponse.arrayBuffer();
    console.log(`Downloaded file, size: ${fileBuffer.byteLength} bytes`);
    
    // Process the document using the existing document processing service
    await processDocument(
      documentId, 
      Buffer.from(fileBuffer), 
      document.file_name, 
      document.document_type
    );
    
    console.log('Document reprocessed successfully');
    
  } catch (error) {
    console.error('Error reprocessing document:', error);
  } finally {
    process.exit();
  }
}

reprocessDocument();