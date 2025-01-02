import { BlobServiceClient, BlobSASPermissions, StorageSharedKeyCredential } from "@azure/storage-blob";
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

  // Generate a unique path for the blob that includes year/month structure
  const now = new Date();
  const blobPath = `${now.getFullYear()}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${randomUUID()}-${file.originalname}`;
  const blockBlobClient = container.getBlockBlobClient(blobPath);

  // Upload the file with content type and cache control
  await blockBlobClient.upload(file.buffer, file.buffer.length, {
    blobHTTPHeaders: {
      blobContentType: file.mimetype,
      blobCacheControl: 'private, max-age=31536000'
    },
    metadata: {
      uploadDate: now.toISOString(),
      originalFileName: file.originalname
    }
  });

  // Return the blob details
  return {
    blobUrl: blockBlobClient.url,
    blobContainer: DEFAULT_CONTAINER,
    blobPath: blobPath,
    fileSize: file.buffer.length,
    uploadDate: now.toISOString()
  };
}

export async function generateSasUrl(blobPath: string, expiryMinutes: number = 60) {
  const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
  const blobClient = containerClient.getBlobClient(blobPath);

  // Generate SAS token that expires in specified minutes
  const sasToken = await blobClient.generateSasUrl({
    permissions: BlobSASPermissions.parse("r"), // Read-only permission
    expiresOn: new Date(Date.now() + expiryMinutes * 60 * 1000),
  });

  return sasToken;
}

// Function to verify if a blob exists and is accessible
export async function verifyBlobExists(blobPath: string): Promise<boolean> {
  try {
    const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
    const blobClient = containerClient.getBlobClient(blobPath);
    return await blobClient.exists();
  } catch (error) {
    console.error('Error verifying blob existence:', error);
    return false;
  }
}