import { BlobServiceClient, BlobSASPermissions } from "@azure/storage-blob";
import { randomUUID } from "crypto";

// Get Azure storage connection string from environment
const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;

// Add more detailed error logging
if (!connectionString) {
  console.error('Azure Storage connection string is missing from environment');
  throw new Error("Azure Storage connection string not configured");
}

console.log('Initializing Azure Storage client with connection string');

// Create client using connection string
const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);

// Default container for storing credential documents  
const DEFAULT_CONTAINER = process.env.AZURE_STORAGE_CONTAINER || "credential-documents";

export async function ensureContainer() {
  try {
    console.log('Ensuring container exists:', DEFAULT_CONTAINER);
    const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
    const exists = await containerClient.exists();
    console.log('Container exists:', exists);

    if (!exists) {
      console.log('Creating container...');
      await containerClient.create({ access: 'blob' });
      console.log('Container created successfully');
    }
    return containerClient;
  } catch (error) {
    console.error('Error ensuring container exists:', error);
    throw new Error(`Failed to ensure container exists: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export interface UploadDocumentOptions {
  userId: number;
  documentType: {
    code: string;
  };
  documentId: string;
}

export async function uploadDocument(file: {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}, options: UploadDocumentOptions) {
  try {
    console.log('Starting document upload with connection string:', connectionString ? 'present' : 'missing');

    if (!options.documentType?.code) {
      throw new Error('Document type code is required');
    }

    console.log('Starting document upload:', {
      filename: file.originalname,
      userId: options.userId,
      documentType: options.documentType.code,
      documentId: options.documentId
    });

    const container = await ensureContainer();

    // Generate the new structured path for the blob
    const currentDate = new Date();
    const dateFolder = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;
    const blobPath = `${options.userId}/${options.documentType.code}_${dateFolder}/${options.documentId}_${file.originalname}`;

    const blockBlobClient = container.getBlockBlobClient(blobPath);

    console.log('Uploading to:', blockBlobClient.url);

    // Upload the file
    await blockBlobClient.upload(file.buffer, file.buffer.length, {
      blobHTTPHeaders: {
        blobContentType: file.mimetype,
        blobContentDisposition: `attachment; filename="${file.originalname}"`
      }
    });

    console.log('Document uploaded successfully');

    return {
      file_url: blockBlobClient.url,
      blobContainer: DEFAULT_CONTAINER,
      blobPath: blobPath,
      fileSize: file.buffer.length,
      contentType: file.mimetype
    };
  } catch (error) {
    console.error('Error uploading document:', error);
    throw new Error(`Failed to upload document: ${error instanceof Error ? error.message : String(error)}`);
  }
}

interface GenerateSasUrlOptions {
  permissions: 'read' | 'write' | 'delete' | 'all';
  expiresInMinutes?: number;
}

export async function generateSasUrl(blobPath: string, options: GenerateSasUrlOptions) {
  try {
    console.log('Generating SAS URL for blob:', {
      blobPath,
      permissions: options.permissions,
      expiresInMinutes: options.expiresInMinutes
    });

    const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
    const blobClient = containerClient.getBlobClient(blobPath);

    // Verify blob exists
    const exists = await blobClient.exists();
    if (!exists) {
      throw new Error(`Blob does not exist: ${blobPath}`);
    }

    // Set up permissions
    const permissions = new BlobSASPermissions();
    if (options.permissions === 'read' || options.permissions === 'all') {
      permissions.read = true;
    }
    if (options.permissions === 'write' || options.permissions === 'all') {
      permissions.write = true;
    }
    if (options.permissions === 'delete' || options.permissions === 'all') {
      permissions.delete = true;
    }

    const startsOn = new Date();
    const expiresOn = new Date(startsOn);
    expiresOn.setMinutes(startsOn.getMinutes() + (options.expiresInMinutes || 60));

    // Generate SAS URL
    const sasUrl = await blobClient.generateSasUrl({
      permissions: permissions,
      expiresOn: expiresOn,
    });

    console.log('Generated SAS URL successfully:', {
      blobPath,
      urlGenerated: true,
      expiresAt: expiresOn
    });

    return sasUrl;
  } catch (error) {
    console.error('Error generating SAS URL:', error);
    throw new Error(`Failed to generate SAS URL: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function deleteDocument(blobPath: string): Promise<{ deleted: boolean; error?: string }> {
  try {
    const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
    const blockBlobClient = containerClient.getBlockBlobClient(blobPath);

    // Check if blob exists before attempting deletion
    const exists = await blockBlobClient.exists();
    if (!exists) {
      console.log('Document does not exist in Azure storage:', { blobPath });
      return {
        deleted: false,
        error: 'Document not found in storage'
      };
    }

    await blockBlobClient.delete();
    console.log('Document deleted successfully:', { blobPath });
    return { deleted: true };
  } catch (error) {
    console.error('Error deleting document:', error);
    return {
      deleted: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

export async function getBlobAsBase64(blobPath: string): Promise<{ base64: string; mimeType: string }> {
  try {
    console.log('Getting blob as base64:', { blobPath });

    const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
    const blobClient = containerClient.getBlobClient(blobPath);

    // Verify blob exists
    const exists = await blobClient.exists();
    if (!exists) {
      throw new Error(`Blob does not exist: ${blobPath}`);
    }

    // Get blob properties for mime type
    const properties = await blobClient.getProperties();
    const mimeType = properties.contentType || 'application/octet-stream';

    // Download the blob
    const downloadResponse = await blobClient.download();

    if (!downloadResponse.readableStreamBody) {
      throw new Error('No readable stream available');
    }

    // Convert stream to base64
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      const stream = downloadResponse.readableStreamBody!;

      stream.on('data', (chunk) => {
        chunks.push(Buffer.from(chunk));
      });

      stream.on('end', () => {
        const buffer = Buffer.concat(chunks);
        const base64 = buffer.toString('base64');
        resolve({
          base64,
          mimeType
        });
      });

      stream.on('error', (error) => {
        console.error('Stream error:', error);
        reject(error);
      });
    });

  } catch (error) {
    console.error('Error getting blob as base64:', error);
    throw error;
  }
}