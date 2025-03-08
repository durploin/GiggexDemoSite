import { BlobServiceClient, BlobSASPermissions, StorageSharedKeyCredential, BlobSASSignatureValues } from "@azure/storage-blob";
import { randomUUID } from "crypto";

if (!process.env.AZURE_STORAGE_CONNECTION_STRING) {
  throw new Error("Azure Storage connection string not configured");
}

export const blobServiceClient = BlobServiceClient.fromConnectionString(
  process.env.AZURE_STORAGE_CONNECTION_STRING
);

// Default container for storing credential documents
const DEFAULT_CONTAINER = "credential-documents";

// Add CORS setup function
export async function setupBlobServiceCORS() {
  try {
    const serviceProperties = await blobServiceClient.getProperties();

    // Configure CORS
    const corsRules = {
      corsRules: [{
        allowedOrigins: ["*"],  // In production, replace with specific domain
        allowedMethods: ["GET", "HEAD", "POST", "OPTIONS", "PUT"],
        allowedHeaders: ["*"],
        exposedHeaders: ["*"],
        maxAgeInSeconds: 3600
      }]
    };

    await blobServiceClient.setProperties({
      ...serviceProperties,
      ...corsRules
    });

    console.log('Successfully configured CORS for blob service');
    return true;
  } catch (error) {
    console.error('Error configuring CORS:', error);
    throw new Error(`Failed to configure CORS: ${error instanceof Error ? error.message : String(error)}`);
  }
}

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
  version?: number;
}

export async function uploadDocument(file: {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}, options: UploadDocumentOptions) {
  try {
    if (!options.documentType?.code) {
      throw new Error('Document type code is required');
    }

    console.log('Starting document upload:', {
      filename: file.originalname,
      userId: options.userId,
      documentType: options.documentType.code,
      documentId: options.documentId,
      version: options.version
    });

    const container = await ensureContainer();

    // Generate the new structured path for the blob
    const currentDate = new Date();
    const dateFolder = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;

    // Add version to path if provided
    const versionSuffix = options.version ? `_v${options.version}` : '';
    const blobPath = `${options.userId}/${options.documentType.code}_${dateFolder}/${options.documentId}${versionSuffix}_${file.originalname}`;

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
      contentType: file.mimetype,
      version: options.version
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

    // Get blob properties to check content type
    const properties = await blobClient.getProperties();
    const contentType = properties.contentType || 'application/octet-stream';
    const isPDF = contentType.includes('pdf') || blobPath.toLowerCase().endsWith('.pdf');

    // Generate SAS token with proper content disposition
    const sasOptions: BlobSASSignatureValues = {
      containerName: DEFAULT_CONTAINER,
      permissions: permissions,
      expiresOn: expiresOn,
      contentDisposition: isPDF ? 'inline' : 'attachment',
      contentType: contentType
    };

    // Generate SAS URL
    const sasUrl = await blobClient.generateSasUrl(sasOptions);

    return sasUrl;
  } catch (error) {
    console.error('Error generating SAS URL:', error);
    throw new Error(`Failed to generate SAS URL: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Helper function to get thumbnail path from original blob path
export function getThumbnailPath(originalBlobPath: string): string {
  const pathParts = originalBlobPath.split('/');
  const fileName = pathParts.pop();
  if (!fileName) throw new Error('Invalid blob path');

  // Extract version from filename if it exists
  const versionMatch = fileName.match(/_v(\d+)/);
  const version = versionMatch ? versionMatch[1] : '';
  const versionSuffix = version ? `_v${version}` : '';

  const thumbnailName = `thumb${versionSuffix}_${fileName.replace(/\.[^/.]+$/, '.png')}`;
  return [...pathParts, thumbnailName].join('/');
}

// Helper function to check if thumbnail exists
export async function doesThumbnailExist(thumbnailPath: string): Promise<boolean> {
  const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
  const blobClient = containerClient.getBlobClient(thumbnailPath);
  return await blobClient.exists();
}

export async function uploadThumbnail(
  thumbnailBuffer: Buffer,
  originalBlobPath: string
): Promise<string> {
  try {
    const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
    const thumbnailPath = getThumbnailPath(originalBlobPath);

    // Always create a new thumbnail for versioned documents
    const blockBlobClient = containerClient.getBlockBlobClient(thumbnailPath);

    await blockBlobClient.upload(thumbnailBuffer, thumbnailBuffer.length, {
      blobHTTPHeaders: {
        blobContentType: 'image/png',
      }
    });

    console.log('Thumbnail uploaded successfully:', thumbnailPath);
    return thumbnailPath;
  } catch (error) {
    console.error('Error uploading thumbnail:', error);
    throw new Error(`Failed to upload thumbnail: ${error instanceof Error ? error.message : String(error)}`);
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

// Add new function for base64 streaming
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

// Add new function for base64 to buffer conversion
export function base64ToBuffer(base64: string): Buffer {
  return Buffer.from(base64, 'base64');
}