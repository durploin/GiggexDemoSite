import { uploadDocumentToBlob } from "./blobStorage";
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

export async function uploadDocument(file: Buffer, options: UploadOptions): Promise<StorageResult> {
  const containerClient = blobServiceClient.getContainerClient(options.container);

  // Sophisticated metadata tagging
  const metadata = {
    contentType: options.contentType,
    documentType: options.documentType,
    processingStatus: 'pending',
    uploadTimestamp: new Date().toISOString(),
    userId: options.userId.toString(),
    credentialType: options.credentialType
  };

  // Versioning support
  const blobName = `${options.documentType}/${options.userId}/${Date.now()}_${options.filename}`;
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  try {
    await blockBlobClient.uploadData(file, {
      metadata,
      blobHTTPHeaders: {
        blobContentType: options.contentType,
        blobContentDisposition: `attachment; filename="${options.filename}"`
      }
    });

    // Queue processing job
    const queueClient = blobServiceClient.getQueueClient('document-processing');
    await queueClient.createIfNotExists();

    await queueClient.sendMessage(Buffer.from(JSON.stringify({
      blobName,
      metadata,
      priority: options.priority || 'normal',
      queuedAt: new Date().toISOString()
    })).toString('base64'));

    return {
      url: blockBlobClient.url,
      name: blobName,
      metadata,
      status: 'uploaded'
    };
  } catch (error) {
    console.error('Error uploading document:', error);
    throw new Error(`Upload failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string): Promise<void> {
  const processingMetadata = {
    startTime: new Date().toISOString(),
    status: 'processing' as const
  };

  try {
    // First upload to blob storage
    const { blobUrl, blobPath } = await uploadDocumentToBlob(
      documentBuffer,
      originalFileName,
      getMimeType(originalFileName)
    );

    // Start document analysis with Form Recognizer
    const analysisResult = await formRecognizerClient.beginAnalyzeDocument(
      "prebuilt-document",
      documentBuffer,
      {
        pages: "1-",
        features: {
          entities: true,
          keyPhrases: true,
          languages: true
        }
      }
    );

    const result = await analysisResult.pollUntilDone();

    // Extract and organize data
    const extractedData = {
      content: result.content,
      confidence: result.confidence,
      pages: result.pages?.length,
      entities: result.entities?.map(e => ({
        category: e.category,
        text: e.text,
        confidence: e.confidence
      })),
      languages: result.languages?.map(l => ({
        name: l.name,
        confidence: l.confidence
      })),
      keyPhrases: result.keyPhrases,
      processedAt: new Date().toISOString()
    };

    // Update document record with both storage and analysis information
    await db.update(credentialDocuments)
      .set({
        blob_url: blobUrl,
        blob_path: blobPath,
        metadata: {
          processingStatus: 'completed',
          extractedData,
          processingMetadata: {
            ...processingMetadata,
            endTime: new Date().toISOString(),
            confidence: extractedData.confidence,
            pageCount: extractedData.pages
          }
        },
        updated_at: new Date(),
      })
      .where(eq(credentialDocuments.id, documentId));

  } catch (error) {
    console.error('Error processing document:', error);

    // Update document with error status
    await db.update(credentialDocuments)
      .set({
        metadata: {
          processingStatus: 'failed',
          error: error instanceof Error ? error.message : String(error),
          processingMetadata: {
            ...processingMetadata,
            endTime: new Date().toISOString()
          }
        },
        updated_at: new Date(),
      })
      .where(eq(credentialDocuments.id, documentId));

    throw error;
  }
}

function getMimeType(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    'pdf': 'application/pdf',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'bmp': 'image/bmp',
    'tiff': 'image/tiff'
  };
  return mimeTypes[extension || ''] || 'application/octet-stream';
}

export interface DocumentProcessingResult {
  documentId: number;
  status: 'completed' | 'failed' | 'processing';
  extractedData?: any;
  error?: string;
  processingMetadata?: {
    startTime: string;
    endTime?: string;
    confidence?: number;
    pageCount?: number;
  };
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
    extractedData: metadata?.extractedData,
    error: metadata?.error,
    processingMetadata: metadata?.processingMetadata
  };
}

interface UploadOptions {
  container: string;
  contentType: string;
  documentType: string;
  filename: string;
  userId: number;
  credentialType: string;
  priority?: 'high' | 'normal' | 'low';
}

interface StorageResult {
  url: string;
  name: string;
  metadata: any;
  status: 'uploaded' | 'failed';
}

async function updateDocumentStatus(documentId: number, update: {
  status: string;
  extractedData?: any;
  uploadResult?: StorageResult;
  error?: string;
  processingMetadata: any;
}): Promise<void> {
  await db.update(credentialDocuments)
    .set({
      metadata: {
        processingStatus: update.status,
        extractedData: update.extractedData,
        uploadInfo: update.uploadResult,
        error: update.error,
        processingMetadata: update.processingMetadata
      },
      updated_at: new Date(),
    })
    .where(eq(credentialDocuments.id, documentId));
}