import { BlobServiceClient, BlobSASPermissions, type ContainerClient } from "@azure/storage-blob";
import { DocumentAnalysisClient, AzureKeyCredential } from "@azure/ai-form-recognizer";
import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";

// Initialize Azure clients
if (!process.env.AZURE_STORAGE_CONNECTION_STRING) {
  throw new Error("Azure Storage connection string not configured");
}

if (!process.env.AZURE_FORM_RECOGNIZER_ENDPOINT || !process.env.AZURE_FORM_RECOGNIZER_KEY) {
  throw new Error("Azure Form Recognizer credentials are not configured");
}

const blobServiceClient = BlobServiceClient.fromConnectionString(
  process.env.AZURE_STORAGE_CONNECTION_STRING
);

const formRecognizerClient = new DocumentAnalysisClient(
  process.env.AZURE_FORM_RECOGNIZER_ENDPOINT,
  new AzureKeyCredential(process.env.AZURE_FORM_RECOGNIZER_KEY)
);

const CONTAINER_NAME = 'credential-documents';

// Supported formats for Form Recognizer
const SUPPORTED_FORMATS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/bmp',
  'image/tiff'
];

// Ensure container exists
async function ensureContainer() {
  const containerClient = blobServiceClient.getContainerClient(CONTAINER_NAME);
  try {
    await containerClient.createIfNotExists();
    console.log(`Container ${CONTAINER_NAME} is ready`);
  } catch (error) {
    console.error('Error ensuring container exists:', error);
    throw error;
  }
  return containerClient;
}

export interface DocumentProcessingResult {
  documentId: number;
  status: 'completed' | 'failed' | 'unsupported_format';
  extractedData?: any;
  error?: string;
}

async function uploadDocumentToBlob(documentBuffer: Buffer, blobName: string): Promise<string> {
  const containerClient = await ensureContainer();
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  console.log(`Uploading document to blob storage: ${blobName}`);

  await blockBlobClient.uploadData(documentBuffer, {
    blobHTTPHeaders: {
      blobContentType: 'application/octet-stream'
    }
  });

  console.log(`Document uploaded successfully to: ${blockBlobClient.url}`);
  return blockBlobClient.url;
}

export async function submitDocumentForProcessing(documentId: number, documentBuffer: Buffer, originalFileName: string): Promise<void> {
  try {
    console.log('Starting document processing:', { documentId, originalFileName });

    // Generate unique blob name
    const blobName = `documents/${documentId}/${originalFileName}`;

    // Upload to blob storage first
    const blobUrl = await uploadDocumentToBlob(documentBuffer, blobName);
    console.log('Document uploaded to blob storage:', blobUrl);

    // Get file extension and mime type
    const fileExtension = originalFileName.split('.').pop()?.toLowerCase();
    const mimeType = {
      'pdf': 'application/pdf',
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'bmp': 'image/bmp',
      'tiff': 'image/tiff'
    }[fileExtension || ''] || 'application/octet-stream';

    // Check if format is supported by Form Recognizer
    const isFormatSupported = SUPPORTED_FORMATS.includes(mimeType);

    if (!isFormatSupported) {
      console.log(`File format ${mimeType} is not supported by Form Recognizer, skipping OCR processing`);
      await db.update(credentialDocuments)
        .set({
          metadata: {
            processingStatus: 'unsupported_format',
            message: 'Document format is not supported for text extraction',
            uploadedUrl: blobUrl
          },
          updatedAt: new Date(),
        })
        .where(eq(credentialDocuments.id, documentId));
      return;
    }

    // Start the analysis process with the document buffer
    console.log('Starting document analysis with Form Recognizer');
    const poller = await formRecognizerClient.beginAnalyzeDocument(
      "prebuilt-document",
      documentBuffer
    );

    console.log('Document analysis started, waiting for results');
    const result = await poller.pollUntilDone();

    console.log('Document analysis completed, processing results');

    // Extract and format the results
    const extractedData = {
      extractedText: result.content,
      keyValuePairs: result.keyValuePairs?.map(kvp => ({
        key: kvp.key?.content || '',
        value: kvp.value?.content || ''
      })) || [],
      extractedDates: result.pages?.flatMap(p => 
        p.lines?.filter(l => /\d{1,2}\/\d{1,2}\/\d{2,4}/.test(l.content))
        .map(l => l.content) || []
      ) || [],
      licensesAndCertifications: result.pages?.flatMap(p => 
        p.lines?.filter(l => /licen[cs]e|certifi(cate|ed)/i.test(l.content))
        .map(l => l.content) || []
      ) || [],
      processedAt: new Date().toISOString()
    };

    console.log('Document analysis processed successfully:', extractedData);

    // Update document record with results
    await db.update(credentialDocuments)
      .set({
        metadata: {
          ocrResults: extractedData,
          processingStatus: 'completed',
          uploadedUrl: blobUrl
        },
        updatedAt: new Date(),
      })
      .where(eq(credentialDocuments.id, documentId));

    console.log('Document processing completed successfully:', { documentId });

  } catch (error) {
    console.error('Error processing document:', error);

    // Update document record with error status
    await db.update(credentialDocuments)
      .set({
        metadata: {
          processingStatus: 'failed',
          error: error instanceof Error ? error.message : String(error),
          processedAt: new Date().toISOString()
        },
        updatedAt: new Date(),
      })
      .where(eq(credentialDocuments.id, documentId));

    throw error;
  }
}

export async function getDocumentProcessingStatus(documentId: number): Promise<DocumentProcessingResult> {
  const document = await db.query.credentialDocuments.findFirst({
    where: eq(credentialDocuments.id, documentId),
  });

  if (!document) {
    throw new Error(`Document not found: ${documentId}`);
  }

  const metadata = document.metadata as any;

  return {
    documentId,
    status: metadata?.processingStatus || 'failed',
    extractedData: metadata?.ocrResults,
    error: metadata?.error,
  };
}