import { BlobServiceClient, BlobSASPermissions, StorageSharedKeyCredential, generateBlobSASQueryParameters } from "@azure/storage-blob";
import { randomUUID } from "crypto";

if (!process.env.AZURE_STORAGE_CONNECTION_STRING) {
  throw new Error("Azure Storage connection string not found");
}

const blobServiceClient = BlobServiceClient.fromConnectionString(
  process.env.AZURE_STORAGE_CONNECTION_STRING
);

// Default container for storing credential documents
const DEFAULT_CONTAINER = "credential-documents";

export async function ensureContainer() {
  try {
    const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
    await containerClient.createIfNotExists();
    console.log('Container ready:', DEFAULT_CONTAINER);
    return containerClient;
  } catch (error) {
    console.error('Error ensuring container exists:', error);
    throw new Error(`Failed to ensure container exists: ${error instanceof Error ? error.message : String(error)}`);
  }
}

interface UploadDocumentOptions {
  userId: number;
  credentialId: number;
  documentId: string | number;
}

export async function uploadDocument(file: {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}, options: UploadDocumentOptions) {
  try {
    const container = await ensureContainer();

    // Generate a structured path for the blob
    const blobPath = `users/${options.userId}/credentials/${options.credentialId}/documents/${options.documentId}_${file.originalname}`;
    const blockBlobClient = container.getBlockBlobClient(blobPath);

    console.log('Uploading document:', {
      originalName: file.originalname,
      blobPath,
      size: file.buffer.length,
      userId: options.userId,
      credentialId: options.credentialId,
      documentId: options.documentId
    });

    // Upload the file
    await blockBlobClient.upload(file.buffer, file.buffer.length, {
      blobHTTPHeaders: {
        blobContentType: file.mimetype
      }
    });

    console.log('Document uploaded successfully:', {
      blobPath,
      url: blockBlobClient.url
    });

    return {
      blobUrl: blockBlobClient.url,
      blobContainer: DEFAULT_CONTAINER,
      blobPath: blobPath,
      fileSize: file.buffer.length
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

export async function deleteDocument(blobPath: string): Promise<{ deleted: boolean, error?: string }> {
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