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

// Ensure container exists with advanced configuration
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
  };
}

async function uploadDocumentToBlob(documentBuffer: Buffer, metadata: any, blobName: string): Promise<string> {
  const containerClient = await ensureContainer();
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  console.log(`Uploading document to blob storage: ${blobName}`);

  await blockBlobClient.uploadData(documentBuffer, {
    blobHTTPHeaders: {
      blobContentType: metadata.contentType || 'application/octet-stream',
      blobContentDisposition: `attachment; filename="${metadata.originalName}"`
    },
    metadata: {
      uploadedBy: metadata.userId.toString(),
      documentType: metadata.documentType,
      credentialId: metadata.credentialId.toString(),
      processingStatus: 'pending',
      uploadTimestamp: new Date().toISOString()
    }
  });

  console.log(`Document uploaded successfully to: ${blockBlobClient.url}`);
  return blockBlobClient.url;
}

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string): Promise<void> {
  const processingMetadata = {
    startTime: new Date().toISOString(),
    attempts: 1,
    status: 'processing' as const
  };

  try {
    console.log('Starting document processing:', { documentId, originalFileName });

    // Generate unique blob name with versioning support
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const blobName = `documents/${documentId}/${timestamp}_${originalFileName}`;

    // Prepare metadata for upload
    const uploadMetadata = {
      contentType: getMimeType(originalFileName),
      originalName: originalFileName,
      userId: documentId, // This should be the actual user ID
      documentType: 'credential',
      credentialId: documentId
    };

    // Upload to blob storage with enhanced metadata
    const blobUrl = await uploadDocumentToBlob(documentBuffer, uploadMetadata, blobName);
    console.log('Document uploaded to blob storage:', blobUrl);

    // Check if format is supported by Form Recognizer
    const isFormatSupported = SUPPORTED_FORMATS.includes(uploadMetadata.contentType);

    if (!isFormatSupported) {
      console.log(`File format ${uploadMetadata.contentType} is not supported by Form Recognizer, skipping OCR processing`);
      await updateDocumentStatus(documentId, {
        status: 'unsupported_format',
        message: 'Document format is not supported for text extraction',
        blobUrl,
        processingMetadata
      });
      return;
    }

    // Start the analysis process with advanced options
    console.log('Starting document analysis with Form Recognizer');
    const poller = await formRecognizerClient.beginAnalyzeDocument(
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
    );

    console.log('Document analysis started, waiting for results');
    const result = await poller.pollUntilDone();

    console.log('Document analysis completed, processing results');

    // Extract and format the results with enhanced metadata
    const extractedData = {
      extractedText: result.content,
      keyValuePairs: result.keyValuePairs?.map(kvp => ({
        key: kvp.key?.content || '',
        value: kvp.value?.content || '',
        confidence: (kvp.key?.confidence || 0 + kvp.value?.confidence || 0) / 2
      })) || [],
      extractedDates: result.pages?.flatMap(p =>
        p.lines?.filter(l => /\d{1,2}\/\d{1,2}\/\d{2,4}/.test(l.content))
          .map(l => ({
            text: l.content,
            confidence: l.spans?.[0]?.confidence || 0
          })) || []
      ) || [],
      entities: result.pages?.flatMap(p =>
        p.lines?.filter(l => /(licen[cs]e|certifi(cate|ed)|registration)/i.test(l.content))
          .map(l => ({
            text: l.content,
            type: 'credential',
            confidence: l.spans?.[0]?.confidence || 0
          })) || []
      ) || [],
      languages: result.languages || [],
      confidence: result.pages?.reduce((acc, page) => 
        acc + (page.spans?.[0]?.confidence || 0), 0) / (result.pages?.length || 1),
      processedAt: new Date().toISOString()
    };

    processingMetadata.endTime = new Date().toISOString();

    // Update document record with enhanced results
    await updateDocumentStatus(documentId, {
      status: 'completed',
      extractedData,
      blobUrl,
      processingMetadata: {
        ...processingMetadata,
        confidence: extractedData.confidence
      }
    });

    console.log('Document processing completed successfully:', { 
      documentId,
      confidence: extractedData.confidence,
      entitiesFound: extractedData.entities.length,
      datesFound: extractedData.extractedDates.length
    });

  } catch (error) {
    console.error('Error processing document:', error);

    // Update document record with detailed error status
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
  message?: string;
  error?: string;
  blobUrl?: string;
  extractedData?: any;
  processingMetadata: any;
}) {
  await db.update(credentialDocuments)
    .set({
      metadata: {
        processingStatus: update.status,
        message: update.message,
        error: update.error,
        uploadedUrl: update.blobUrl,
        extractedData: update.extractedData,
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

export async function getDocumentProcessingStatus(documentId: number): Promise<DocumentProcessingResult> {
  const document = await db.query.credentialDocuments.findFirst({
    where: eq(credentialDocuments.id, documentId),
  });

  if (!document) {
    throw new Error(`Document not found: ${documentId}`);
  }

  const metadata = document.metadata as any;
  const processingMetadata = metadata?.processingMetadata || {
    startTime: metadata?.processedAt,
    attempts: 1
  };

  return {
    documentId,
    status: metadata?.processingStatus || 'failed',
    extractedData: metadata?.extractedData,
    error: metadata?.error,
    processingMetadata
  };
}