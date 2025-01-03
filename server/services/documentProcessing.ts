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
  status: 'completed' | 'failed';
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

async function getDocumentBlob(containerClient: ContainerClient, blobPath: string): Promise<Buffer> {
  console.log('Attempting to download blob:', blobPath);
  const blobClient = containerClient.getBlobClient(blobPath);

  try {
    const exists = await blobClient.exists();
    if (!exists) {
      throw new Error(`Blob does not exist: ${blobPath}`);
    }

    const downloadResponse = await blobClient.download();
    if (!downloadResponse.readableStreamBody) {
      throw new Error("Could not download blob");
    }

    // Convert stream to buffer
    const chunks: Buffer[] = [];
    for await (const chunk of downloadResponse.readableStreamBody) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  } catch (error) {
    console.error('Error downloading blob:', error);
    throw error;
  }
}

export async function submitDocumentForProcessing(documentId: number, documentBuffer: Buffer, originalFileName: string): Promise<void> {
  try {
    console.log('Starting document processing:', { documentId, originalFileName });

    // Generate unique blob name
    const blobName = `documents/${documentId}/${originalFileName}`;

    // Upload to blob storage first
    const blobUrl = await uploadDocumentToBlob(documentBuffer, blobName);
    console.log('Document uploaded to blob storage:', blobUrl);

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
      contentLength: result.content?.length || 0,
      confidence: result.pages?.[0]?.confidence || 0,
      keyValuePairsCount: result.keyValuePairs?.length || 0,
      datesFound: result.pages?.flatMap(p => 
        p.lines?.filter(l => /\d{1,2}\/\d{1,2}\/\d{2,4}/.test(l.content))
        .map(l => l.content) || []
      ).length || 0,
      licensesFound: result.pages?.flatMap(p => 
        p.lines?.filter(l => /licen[cs]e/i.test(l.content))
        .map(l => l.content) || []
      ).length || 0,
      driversLicenseFound: /driver'?s? licen[cs]e/i.test(result.content || '')
    };

    console.log('Document analysis processed successfully:', extractedData);

    // Update document record with results
    await db.update(credentialDocuments)
      .set({
        metadata: {
          ocrResults: {
            extractedText: result.content,
            keyValuePairs: result.keyValuePairs?.map(kvp => ({
              key: kvp.key?.content || '',
              value: kvp.value?.content || ''
            })),
            processedAt: new Date().toISOString(),
            confidence: result.pages?.[0]?.confidence || 0
          },
          processingStatus: 'completed',
          blobUrl: blobUrl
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
          ocrResults: {
            error: error instanceof Error ? error.message : String(error),
            processedAt: new Date().toISOString()
          },
          processingStatus: 'failed'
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
    error: metadata?.ocrResults?.error,
  };
}