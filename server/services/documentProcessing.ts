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

// Sophisticated blob storage integration
export async function uploadDocument(file: Buffer, options: UploadOptions): Promise<StorageResult> {
  const containerClient = blobServiceClient.getContainerClient(options.container);

  // Advanced metadata tagging
  const metadata = {
    contentType: options.contentType,
    documentType: options.documentType,
    processingStatus: 'pending',
    uploadTimestamp: new Date().toISOString(),
    userId: options.userId.toString(),
    credentialType: options.credentialType
  };

  // Versioning support
  const blobName = generateVersionedBlobName(options);
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  await blockBlobClient.uploadData(file, {
    metadata,
    blobHTTPHeaders: {
      blobContentType: options.contentType,
      blobContentDisposition: `attachment; filename="${options.filename}"`
    }
  });

  // Document processing queue integration
  await queueProcessingJob({
    blobName,
    metadata,
    priority: options.priority || 'normal'
  });

  return {
    url: blockBlobClient.url,
    name: blobName,
    metadata,
    status: 'uploaded'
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

function generateVersionedBlobName(options: UploadOptions): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const version = `v${Date.now()}`;
  return `${options.documentType}/${options.userId}/${version}_${options.filename}`;
}

async function queueProcessingJob(jobDetails: {
  blobName: string;
  metadata: any;
  priority: string;
}): Promise<void> {
  // Implementation for queueing document processing jobs
  const queueClient = blobServiceClient.getQueueClient('document-processing');
  await queueClient.createIfNotExists();

  await queueClient.sendMessage(Buffer.from(JSON.stringify({
    ...jobDetails,
    queuedAt: new Date().toISOString()
  })).toString('base64'));
}

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string): Promise<void> {
  let processingMetadata = {
    startTime: new Date().toISOString(),
    attempts: 1,
    status: 'processing' as const
  };

  try {
    // Upload document with versioning and metadata
    const uploadResult = await uploadDocument(documentBuffer, {
      container: 'credential-documents',
      contentType: getMimeType(originalFileName),
      documentType: 'credential',
      filename: originalFileName,
      userId: documentId,
      credentialType: 'document',
      priority: 'normal'
    });

    // Start analysis with advanced features
    const analysisResult = await formRecognizerClient.beginAnalyzeDocument(
      "prebuilt-document",
      documentBuffer,
      {
        pages: "1-",
        features: {
          entities: true,
          keyPhrases: true,
          languages: true,
          extractHandwrittenText: true
        }
      }
    ).pollUntilDone();

    const extractedData = {
      content: analysisResult.content,
      confidence: analysisResult.confidence,
      pages: analysisResult.pages?.length,
      entities: analysisResult.entities?.map(e => ({
        category: e.category,
        text: e.text,
        confidence: e.confidence
      })),
      languages: analysisResult.languages?.map(l => ({
        name: l.name,
        confidence: l.confidence
      })),
      keyPhrases: analysisResult.keyPhrases,
      handwrittenText: analysisResult.pages?.flatMap(p => 
        p.lines?.filter(l => l.appearance?.style === 'handwriting')
          .map(l => ({
            text: l.content,
            confidence: l.confidence
          }))
      ),
      processedAt: new Date().toISOString()
    };

    // Update document status with comprehensive metadata
    await updateDocumentStatus(documentId, {
      status: 'completed',
      extractedData,
      uploadResult,
      processingMetadata: {
        ...processingMetadata,
        endTime: new Date().toISOString(),
        confidence: extractedData.confidence,
        pageCount: extractedData.pages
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
    confidence: number;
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

const CONTAINER_NAME = 'credential-documents';

// SUPPORTED_FORMATS remains implicitly unchanged

async function ensureContainer() {
  const containerClient = blobServiceClient.getContainerClient(CONTAINER_NAME);
  try {
    await containerClient.createIfNotExists({
      metadata: {
        purpose: 'credential-storage',
        created: new Date().toISOString(),
        version: '2.0'
      }
    });
    console.log(`Container ${CONTAINER_NAME} is ready`);
  } catch (error) {
    console.error('Error ensuring container exists:', error);
    throw error;
  }
  return containerClient;
}