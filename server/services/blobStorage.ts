import { BlobServiceClient } from "@azure/storage-blob";

if (!process.env.AZURE_STORAGE_CONNECTION_STRING) {
  throw new Error("Azure Storage Connection string not found");
}

const blobServiceClient = BlobServiceClient.fromConnectionString(
  process.env.AZURE_STORAGE_CONNECTION_STRING
);

// Container name for storing credential documents
const containerName = "credential-documents";

// Initialize container
async function initializeContainer() {
  const containerClient = blobServiceClient.getContainerClient(containerName);
  await containerClient.createIfNotExists();
  return containerClient;
}

// Upload document to blob storage
export async function uploadDocumentToBlob(
  fileBuffer: Buffer,
  fileName: string,
  contentType: string
): Promise<{ blobUrl: string; blobPath: string }> {
  const containerClient = await initializeContainer();
  const blobName = `${Date.now()}-${fileName}`;
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  await blockBlobClient.upload(fileBuffer, fileBuffer.length, {
    blobHTTPHeaders: { blobContentType: contentType }
  });

  return {
    blobUrl: blockBlobClient.url,
    blobPath: blobName
  };
}

// Delete document from blob storage
export async function deleteDocumentFromBlob(blobPath: string): Promise<void> {
  const containerClient = await initializeContainer();
  const blockBlobClient = containerClient.getBlockBlobClient(blobPath);
  await blockBlobClient.delete();
}