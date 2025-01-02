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
  const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
  await containerClient.createIfNotExists();  // No access type specified = private
  return containerClient;
}

export async function uploadDocument(file: {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}) {
  const container = await ensureContainer();

  // Generate a unique path for the blob
  const blobPath = `${new Date().getFullYear()}/${new Date().getMonth() + 1}/${randomUUID()}-${file.originalname}`;
  const blockBlobClient = container.getBlockBlobClient(blobPath);

  // Upload the file
  await blockBlobClient.upload(file.buffer, file.buffer.length, {
    blobHTTPHeaders: {
      blobContentType: file.mimetype
    }
  });

  return {
    blobUrl: blockBlobClient.url,
    blobContainer: DEFAULT_CONTAINER,
    blobPath: blobPath,
    fileSize: file.buffer.length
  };
}

interface GenerateSasUrlOptions {
  permissions: 'read' | 'write' | 'delete' | 'all';
  expiresInMinutes?: number;
}

export async function generateSasUrl(blobPath: string, options: GenerateSasUrlOptions) {
  const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
  const blobClient = containerClient.getBlobClient(blobPath);

  // Set up permissions based on the options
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

  // Generate SAS token
  const sasToken = await blobClient.generateSasUrl({
    permissions: permissions,
    expiresOn: expiresOn,
  });

  return sasToken;
}

export async function deleteDocument(blobPath: string) {
  const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
  const blockBlobClient = containerClient.getBlockBlobClient(blobPath);
  await blockBlobClient.delete();
}