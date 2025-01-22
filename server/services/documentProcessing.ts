import { uploadDocument } from "./azure-storage";
import { DocumentAnalysisClient, AzureKeyCredential } from "@azure/ai-form-recognizer";
import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";

// Initialize Azure Document Intelligence client
if (!process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT || !process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY) {
  throw new Error("Azure Document Intelligence credentials are not configured");
}

const client = new DocumentAnalysisClient(
  process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT,
  new AzureKeyCredential(process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY)
);

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string): Promise<void> {
  const processingMetadata = {
    startTime: new Date().toISOString(),
    status: 'processing' as const
  };

  try {
    // First upload to blob storage using the working azure-storage.ts implementation
    const uploadResult = await uploadDocument(
      {
        buffer: documentBuffer,
        originalname: originalFileName,
        mimetype: getMimeType(originalFileName),
      },
      {
        userId: documentId, // Using documentId as userId temporarily
        credentialId: documentId,
        documentId: documentId.toString()
      }
    );

    // Start document analysis with Document Intelligence
    const poller = await client.beginAnalyzeDocument(
      "prebuilt-idDocument",
      documentBuffer
    );

    const result = await poller.pollUntilDone();

    // Extract and organize data
    const documents = result.documents;
    let extractedData: any = {
      processedAt: new Date().toISOString()
    };

    if (documents && documents.length > 0) {
      const doc = documents[0];

      if (doc.docType === "idDocument.driverLicense") {
        const fields = doc.fields;
        extractedData = {
          ...extractedData,
          content: "Driver's License Information",
          keyValuePairs: [
            { key: { content: "First Name" }, value: { content: fields.FirstName?.valueString || 'N/A' } },
            { key: { content: "Last Name" }, value: { content: fields.LastName?.valueString || 'N/A' } },
            { key: { content: "Date of Birth" }, value: { content: fields.DateOfBirth?.valueDate || 'N/A' } },
            { key: { content: "License Number" }, value: { content: fields.DocumentNumber?.valueString || 'N/A' } }
          ]
        };
      }
    }

    // Update document record with analysis information
    await db.update(credentialDocuments)
      .set({
        storage_path: uploadResult.blobPath,
        metadata: {
          processingStatus: 'completed',
          extractedData,
          processingMetadata: {
            ...processingMetadata,
            endTime: new Date().toISOString()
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