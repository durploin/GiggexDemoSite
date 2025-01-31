import { BlobServiceClient, BlobSASPermissions, StorageSharedKeyCredential } from "@azure/storage-blob";
import { randomUUID } from "crypto";
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';

if (!process.env.AZURE_STORAGE_CONNECTION_STRING) {
  throw new Error("Azure Storage connection string not configured");
}

const blobServiceClient = BlobServiceClient.fromConnectionString(
  process.env.AZURE_STORAGE_CONNECTION_STRING
);

// Default container for storing credential documents
const DEFAULT_CONTAINER = "credential-documents";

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
      documentId: options.documentId
    });

    const container = await ensureContainer();

    // Generate the new structured path for the blob
    const currentDate = new Date();
    const dateFolder = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;
    const blobPath = `${options.userId}/${options.documentType.code}_${dateFolder}/${options.documentId}_${file.originalname}`;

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
      contentType: file.mimetype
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

// Add after the getBlobAsBase64 function
export async function convertPDFPageToPNG(pdfBuffer: Buffer, pageNumber: number = 0): Promise<Buffer> {
  try {
    // Load the PDF document
    const pdfDoc = await PDFDocument.load(pdfBuffer);

    // Get the specified page
    const pages = pdfDoc.getPages();
    if (pageNumber >= pages.length) {
      throw new Error(`Page ${pageNumber} does not exist in PDF`);
    }

    const page = pages[pageNumber];
    const { width, height } = page.getSize();

    // Create a new PDF with just the first page
    const singlePagePDF = await PDFDocument.create();
    const [copiedPage] = await singlePagePDF.copyPages(pdfDoc, [pageNumber]);
    singlePagePDF.addPage(copiedPage);

    // Save the single-page PDF
    const singlePageBuffer = await singlePagePDF.save();

    // Convert to PNG using Sharp
    const pngBuffer = await sharp(singlePageBuffer)
      .png()
      .resize(800, undefined, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .toBuffer();

    return pngBuffer;
  } catch (error) {
    console.error('Error converting PDF to PNG:', error);
    throw new Error(`Failed to convert PDF to PNG: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function generateAndStorePDFThumbnail(pdfBlobPath: string): Promise<string> {
  try {
    console.log('Generating thumbnail for PDF:', pdfBlobPath);

    // Get the PDF content
    const containerClient = blobServiceClient.getContainerClient(DEFAULT_CONTAINER);
    const pdfBlobClient = containerClient.getBlobClient(pdfBlobPath);

    // Download the PDF
    const downloadResponse = await pdfBlobClient.download();
    const chunks: Buffer[] = [];

    await new Promise((resolve, reject) => {
      downloadResponse.readableStreamBody!.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      downloadResponse.readableStreamBody!.on('end', () => resolve(undefined));
      downloadResponse.readableStreamBody!.on('error', reject);
    });

    const pdfBuffer = Buffer.concat(chunks);

    // Convert first page to PNG
    const pngBuffer = await convertPDFPageToPNG(pdfBuffer, 0);

    // Generate thumbnail path
    const thumbnailPath = pdfBlobPath.replace('.pdf', '_thumb.png');

    // Upload thumbnail
    const thumbnailBlobClient = containerClient.getBlockBlobClient(thumbnailPath);
    await thumbnailBlobClient.upload(pngBuffer, pngBuffer.length, {
      blobHTTPHeaders: {
        blobContentType: 'image/png'
      }
    });

    console.log('Thumbnail generated and stored:', thumbnailPath);
    return thumbnailPath;

  } catch (error) {
    console.error('Error generating PDF thumbnail:', error);
    throw new Error(`Failed to generate PDF thumbnail: ${error instanceof Error ? error.message : String(error)}`);
  }
}