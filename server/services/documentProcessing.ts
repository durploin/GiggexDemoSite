import { uploadDocument } from "./azure-storage";
import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq } from "drizzle-orm";

// Initialize Azure Document Intelligence
if (!process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT || !process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY) {
  throw new Error("Azure Document Intelligence credentials are not configured");
}

const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT.replace(/\/$/, '');
const apiKey = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string): Promise<void> {
  const processingMetadata = {
    startTime: new Date().toISOString(),
    status: 'processing' as const
  };

  try {
    // Upload to blob storage using the working azure-storage.ts implementation
    const uploadResult = await uploadDocument(
      {
        buffer: documentBuffer,
        originalname: originalFileName,
        mimetype: getMimeType(originalFileName),
      },
      {
        userId: documentId,
        credentialId: documentId,
        documentId: documentId.toString()
      }
    );

    // Call Azure Document Intelligence REST API with the corrected endpoint URL
    const analyzeUrl = `${endpoint}/documentintelligence/documentModels/prebuilt-idDocument:analyze?api-version=2024-11-30&stringIndexType=utf16CodeUnit`;
    console.log('Calling Document Intelligence API:', analyzeUrl);

    const response = await fetch(analyzeUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'Ocp-Apim-Subscription-Key': apiKey
      },
      body: documentBuffer
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Document Intelligence API error:', {
        status: response.status,
        statusText: response.statusText,
        error: errorText
      });
      throw new Error(`Document Intelligence API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    // Get operation location from headers
    const operationLocation = response.headers.get('Operation-Location');
    if (!operationLocation) {
      throw new Error('Operation-Location header not found in response');
    }

    // Poll until analysis is complete
    let result;
    while (true) {
      const pollResponse = await fetch(operationLocation, {
        headers: {
          'Ocp-Apim-Subscription-Key': apiKey
        }
      });

      if (!pollResponse.ok) {
        throw new Error(`Polling error: ${pollResponse.status} ${pollResponse.statusText}`);
      }

      result = await pollResponse.json();
      if (result.status === 'succeeded' || result.status === 'failed') {
        break;
      }

      // Wait before polling again
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (result.status === 'failed') {
      throw new Error(`Analysis failed: ${result.error?.message || 'Unknown error'}`);
    }

    // Extract and organize data
    const documents = result.analyzeResult?.documents;
    let extractedData: any = {
      processedAt: new Date().toISOString()
    };

    if (documents && documents.length > 0) {
      const doc = documents[0];
      const fields = doc.fields;

      if (doc.docType === "idDocument.driverLicense") {
        const {
          FirstName,
          LastName,
          DocumentNumber,
          DateOfBirth,
          DateOfExpiration,
          Address,
          AddressCity,
          AddressState,
          AddressPostalCode,
          DateOfIssue,
          Height,
          Weight
        } = fields;

        extractedData = {
          ...extractedData,
          content: "Driver's License Information",
          keyValuePairs: [
            { key: { content: "First Name" }, value: { content: FirstName?.content || 'N/A' } },
            { key: { content: "Last Name" }, value: { content: LastName?.content || 'N/A' } },
            { key: { content: "Date of Birth" }, value: { content: DateOfBirth?.content || 'N/A' } },
            { key: { content: "License Number" }, value: { content: DocumentNumber?.content || 'N/A' } },
            { key: { content: "Address" }, value: { content: Address?.content || 'N/A' } },
            { key: { content: "City" }, value: { content: AddressCity?.content || 'N/A' } },
            { key: { content: "State" }, value: { content: AddressState?.content || 'N/A' } },
            { key: { content: "Zip" }, value: { content: AddressPostalCode?.content || 'N/A' } },
            { key: { content: "Issue Date" }, value: { content: DateOfIssue?.content || 'N/A' } },
            { key: { content: "Height" }, value: { content: Height?.content || 'N/A' } },
            { key: { content: "Weight" }, value: { content: Weight?.content || 'N/A' } }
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