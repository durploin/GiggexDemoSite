import { BlobServiceClient, BlobSASPermissions, QueueServiceClient } from "@azure/storage-blob";
import { DocumentAnalysisClient, AzureKeyCredential, PrebuiltModels } from "@azure/ai-form-recognizer";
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

const queueServiceClient = QueueServiceClient.fromConnectionString(
  process.env.AZURE_STORAGE_CONNECTION_STRING
);

const formRecognizerClient = new DocumentAnalysisClient(
  process.env.AZURE_FORM_RECOGNIZER_ENDPOINT,
  new AzureKeyCredential(process.env.AZURE_FORM_RECOGNIZER_KEY)
);

export async function uploadDocument(file: Buffer, options: UploadOptions): Promise<StorageResult> {
  const containerClient = blobServiceClient.getContainerClient(options.container);

  // Enhanced metadata tagging
  const metadata = {
    contentType: options.contentType,
    documentType: options.documentType,
    processingStatus: 'pending',
    uploadTimestamp: new Date().toISOString(),
    userId: options.userId.toString(),
    credentialType: options.credentialType,
    version: `v${Date.now()}`
  };

  // Advanced versioning support
  const blobName = generateVersionedBlobName(options);
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  await blockBlobClient.uploadData(file, {
    metadata,
    blobHTTPHeaders: {
      blobContentType: options.contentType,
      blobContentDisposition: `attachment; filename="${options.filename}"`
    }
  });

  // Enhanced document processing queue
  const queueClient = queueServiceClient.getQueueClient('document-processing');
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
}

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string): Promise<void> {
  const processingMetadata = {
    startTime: new Date().toISOString(),
    attempts: 1,
    status: 'processing' as const
  };

  try {
    // Upload document with enhanced versioning
    const uploadResult = await uploadDocument(documentBuffer, {
      container: 'credential-documents',
      contentType: getMimeType(originalFileName),
      documentType: 'credential',
      filename: originalFileName,
      userId: documentId,
      credentialType: 'document',
      priority: 'normal'
    });

    // Enhanced document analysis
    const poller = await formRecognizerClient.beginAnalyzeDocument(
      PrebuiltModels.PrebuiltDocument,
      documentBuffer,
      {
        pages: ["1-"],
        features: {
          ocrData: true,
          keyValuePairs: true,
          documentClassification: true,
          entities: true,
          styles: true,
          languages: true
        }
      }
    );

    const result = await poller.pollUntilDone();

    const extractedData = {
      content: result.content,
      pageCount: result.pages?.length,
      languages: result.languages?.map(l => ({
        languageCode: l.languageCode,
        confidence: l.confidence
      })),
      entities: result.entities?.map(e => ({
        category: e.category,
        subCategory: e.subCategory,
        content: e.content,
        confidence: e.confidence
      })),
      documentType: result.documentType,
      processedAt: new Date().toISOString()
    };

    // Update document status with enhanced metadata
    await updateDocumentStatus(documentId, {
      status: 'completed',
      extractedData,
      uploadResult,
      processingMetadata: {
        ...processingMetadata,
        endTime: new Date().toISOString(),
        confidence: result.confidence,
        pageCount: extractedData.pageCount
      }
    });

  } catch (error) {
    console.error('Error processing document:', error);

    await updateDocumentStatus(documentId, {
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
      processingMetadata: {
        ...processingMetadata,
        endTime: new Date().toISOString()
      }
    });

    throw error;
  }
}

// Helper functions with proper typing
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

function generateVersionedBlobName(options: UploadOptions): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const version = `v${Date.now()}`;
  return `${options.documentType}/${options.userId}/${version}_${options.filename}`;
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
  status: 'completed' | 'failed' | 'unsupported_format' | 'processing';
  extractedData?: any;
  error?: string;
  processingMetadata?: {
    startTime: string;
    endTime?: string;
    attempts: number;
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