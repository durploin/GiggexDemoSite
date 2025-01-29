import { BlobServiceClient, StorageSharedKeyCredential } from "@azure/storage-blob";

// Example function to get a blob URL with SAS token
async function getBlobUrl(blobPath: string) {
  // Azure Storage account credentials
  const accountName = process.env.AZURE_STORAGE_ACCOUNT_NAME;
  const accountKey = process.env.AZURE_STORAGE_ACCOUNT_KEY;
  const containerName = "credential-documents"; // Your container name
  
  // Create credentials and client
  const sharedKeyCredential = new StorageSharedKeyCredential(
    accountName,
    accountKey
  );
  
  const blobServiceClient = new BlobServiceClient(
    `https://${accountName}.blob.core.windows.net`,
    sharedKeyCredential
  );

  // Get container client
  const containerClient = blobServiceClient.getContainerClient(containerName);
  
  // Get blob client
  const blobClient = containerClient.getBlobClient(blobPath);

  // Get URL - this will be the full URL to access the blob
  const url = blobClient.url;
  
  return url;
}

// Example usage:
// const blobUrl = await getBlobUrl("3/driver_lic_2025-01-29/144_dl6.jpg");
// Then use this URL in an <img> tag:
// <img src={blobUrl} alt="Document thumbnail" />
