import { BlobServiceClient } from "@azure/storage-blob";

if (!process.env.AZURE_STORAGE_CONNECTION_STRING) {
  throw new Error("Azure Storage Connection string not found");
}

const blobServiceClient = BlobServiceClient.fromConnectionString(
  process.env.AZURE_STORAGE_CONNECTION_STRING
);

// Container name for storing credential documents
const containerName = "credential-documents";

// Test container connection and creation
async function testConnection() {
  try {
    const containerClient = blobServiceClient.getContainerClient(containerName);
    const exists = await containerClient.exists();
    console.log(`Container exists: ${exists}`);

    if (!exists) {
      console.log(`Creating container: ${containerName}`);
      const createResponse = await containerClient.create({
        access: 'blob'
      });
      console.log(`Container created successfully: ${createResponse.requestId}`);
    }

    return containerClient;
  } catch (error) {
    console.error('Storage Error:', {
      message: error.message,
      code: error.code,
      details: error.details
    });
    throw error;
  }
}

// Initialize container with better error handling
async function initializeContainer() {
  try {
    const containerClient = await testConnection();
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