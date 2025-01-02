import { BlobServiceClient, BlobSASPermissions } from "@azure/storage-blob";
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
  await containerClient.createIfNotExists({
    access: 'private' // Private access, we'll use SAS tokens for access
  });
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

export async function generateSasUrl(blobUrl: string, expiryMinutes: number = 60) {
  // Extract container and blob path from URL
  const url = new URL(blobUrl);
  const pathParts = url.pathname.split('/');
  const containerName = pathParts[1];
  const blobPath = pathParts.slice(2).join('/');

  const containerClient = blobServiceClient.getContainerClient(containerName);
  const blobClient = containerClient.getBlobClient(blobPath);

  // Generate SAS token that expires in specified minutes
  const sasToken = await blobClient.generateSasUrl({
    permissions: BlobSASPermissions.parse("r"), // Read-only permission
    expiresOn: new Date(Date.now() + expiryMinutes * 60 * 1000),
  });

  return sasToken;
}