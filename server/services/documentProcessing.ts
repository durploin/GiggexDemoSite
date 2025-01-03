import { BlobServiceClient } from "@azure/storage-blob";
import { DocumentAnalysisClient } from "@azure/ai-form-recognizer";
import { db } from "@db";
import { credentialDocuments, type InsertCredentialDocument } from "@db/schema";
import { eq } from "drizzle-orm";
import { AzureKeyCredential } from "@azure/ai-form-recognizer";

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

export interface DocumentProcessingResult {
  documentId: number;
  status: 'completed' | 'failed';
  extractedData?: any;
  error?: string;
}

export async function submitDocumentForProcessing(documentId: number, blobPath: string): Promise<void> {
  try {
    console.log('Submitting document for processing:', { documentId, blobPath });

    // Get the container client
    const containerClient = blobServiceClient.getContainerClient('credential-documents');
    const blobClient = containerClient.getBlobClient(blobPath);

    // Generate a SAS URL for Form Recognizer to access the blob
    const sasUrl = await blobClient.generateSasUrl({
      permissions: { read: true },
      expiresOn: new Date(new Date().valueOf() + 3600 * 1000), // 1 hour from now
      contentType: 'application/octet-stream'
    });

    // Start the analysis process
    const poller = await formRecognizerClient.beginAnalyzeDocument(
      "prebuilt-document",
      { sourceUrl: sasUrl }
    );

    // Wait for the analysis to complete
    const result = await poller.pollUntilDone();

    // Process and store results
    const extractedData = {
      content: result.content,
      pages: result.pages?.length,
      keyValuePairs: result.keyValuePairs?.map(kvp => ({
        key: kvp.key?.content,
        value: kvp.value?.content,
      })),
      tables: result.tables?.map(table => ({
        rowCount: table.rowCount,
        columnCount: table.columnCount,
        cells: table.cells.map(cell => ({
          content: cell.content,
          rowIndex: cell.rowIndex,
          columnIndex: cell.columnIndex,
        })),
      })),
    };

    // Update document record with results
    await db.update(credentialDocuments)
      .set({
        metadata: {
          ...result,
          processingStatus: 'completed',
          extractedData,
          processedAt: new Date().toISOString(),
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
          processedAt: new Date().toISOString(),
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
    extractedData: metadata?.extractedData,
    error: metadata?.error,
  };
}