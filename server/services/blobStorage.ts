import { BlobServiceClient } from "@azure/storage-blob";

if (!process.env.AZURE_STORAGE_CONNECTION_STRING) {
  throw new Error("Azure Storage Connection string not found");
}

const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;

// Basic validation of connection string format
if (!connectionString.includes('DefaultEndpointsProtocol=') || 
    !connectionString.includes('AccountName=') || 
    !connectionString.includes('AccountKey=')) {
  throw new Error("Invalid Azure Storage connection string format");
}

console.log("Azure Storage connection string format validated");
console.log("Account Name:", connectionString.split('AccountName=')[1].split(';')[0]);
console.log("Endpoint Protocol:", connectionString.split('DefaultEndpointsProtocol=')[1].split(';')[0]);

const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);

// Container name for storing credential documents
const containerName = "credential-documents";
console.log("Using container name:", containerName);

// Test container connection
async function testConnection() {
  try {
    console.log("Testing Azure Storage connection...");
    const containerClient = blobServiceClient.getContainerClient(containerName);

    // Test if we can actually connect
    console.log("Checking if container exists...");
    const exists = await containerClient.exists();
    console.log(`Container "${containerName}" exists:`, exists);

    if (!exists) {
      console.log(`Creating container: ${containerName}`);
      const createResponse = await containerClient.create({
        access: 'blob'
      });
      console.log("Container created successfully:", {
        requestId: createResponse.requestId,
        date: createResponse.date
      });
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
  console.log("Starting upload for file:", fileName);
  console.log("Content type:", contentType);

  const containerClient = await initializeContainer();
  const blobName = `${Date.now()}-${fileName}`;
  console.log("Generated blob name:", blobName);

  const blockBlobClient = containerClient.getBlockBlobClient(blobName);
  console.log("Uploading to path:", blockBlobClient.url);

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