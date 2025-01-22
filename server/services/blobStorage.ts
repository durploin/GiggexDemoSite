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
  try {
    const containerClient = blobServiceClient.getContainerClient(containerName);
    // Create container if it doesn't exist
    const createContainerResponse = await containerClient.createIfNotExists({
      access: 'blob' // Allow public access to blobs
    });

    if (createContainerResponse.succeeded) {
      console.log(`Container "${containerName}" created successfully`);
    }

    return containerClient;
  } catch (error) {
    console.error(`Error initializing container: ${error}`);
    throw error;
  }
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