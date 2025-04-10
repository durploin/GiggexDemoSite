import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq, and, inArray, desc } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processPassport } from "./passportProcessing";
import { processStateId } from "./stateIdProcessing";
import { processMilitaryId } from "./militaryIdProcessing";
import { processCV } from "./CVProcessing";
import { uploadDocument, uploadThumbnail, generateSasUrl } from './azure-storage';

// Helper function to format identification data for display in the CV's Identification tab
export async function formatIdentificationData(docType: string, data: any): Promise<string> {
  let formattedData = "";
  
  switch(docType) {
    case 'driver_lic':
      formattedData = `Name: ${data.firstName || ''} ${data.middleName || ''} ${data.lastName || ''}\n`;
      if (data.dateOfBirth) formattedData += `Date of Birth: ${data.dateOfBirth}\n`;
      if (data.documentNumber) formattedData += `Driver's License Number: ${data.documentNumber}\n`;
      
      // Format address
      const address = [data.address1, data.address2].filter(Boolean).join(', ');
      const cityStateZip = [data.city, data.state, data.zipCode].filter(Boolean).join(', ');
      if (address || cityStateZip) {
        formattedData += `Address: ${address}${address && cityStateZip ? ', ' : ''}${cityStateZip}\n`;
      }
      
      if (data.issueDate) formattedData += `Issue Date: ${data.issueDate}\n`;
      if (data.height) formattedData += `Height: ${data.height}\n`;
      if (data.weight) formattedData += `Weight: ${data.weight}\n`;
      break;
      
    case 'passport':
      formattedData = `Name: ${data.firstName || ''} ${data.middleName || ''} ${data.lastName || ''}\n`;
      if (data.dateOfBirth) formattedData += `Date of Birth: ${data.dateOfBirth}\n`;
      if (data.passportNumber || data.documentNumber) formattedData += `Passport Number: ${data.passportNumber || data.documentNumber}\n`;
      if (data.nationality) formattedData += `Nationality: ${data.nationality}\n`;
      if (data.issuingCountry) formattedData += `Issuing Country: ${data.issuingCountry}\n`;
      if (data.sex) formattedData += `Sex: ${data.sex}\n`;
      if (data.issueDate) formattedData += `Issue Date: ${data.issueDate}\n`;
      if (data.expirationDate) formattedData += `Expiration Date: ${data.expirationDate}\n`;
      break;
      
    case 'military_id':
      formattedData = `Name: ${data.firstName || ''} ${data.middleName || ''} ${data.lastName || ''}\n`;
      if (data.rank) formattedData += `Rank: ${data.rank}\n`;
      if (data.branch) formattedData += `Branch: ${data.branch}\n`;
      if (data.documentNumber || data.idNumber) formattedData += `ID Number: ${data.documentNumber || data.idNumber}\n`;
      if (data.dateOfBirth) formattedData += `Date of Birth: ${data.dateOfBirth}\n`;
      if (data.issueDate) formattedData += `Issue Date: ${data.issueDate}\n`;
      if (data.expirationDate) formattedData += `Expiration Date: ${data.expirationDate}\n`;
      break;
      
    case 'state_id':
      formattedData = `Name: ${data.firstName || ''} ${data.middleName || ''} ${data.lastName || ''}\n`;
      if (data.dateOfBirth) formattedData += `Date of Birth: ${data.dateOfBirth}\n`;
      if (data.documentNumber || data.idNumber) formattedData += `ID Number: ${data.documentNumber || data.idNumber}\n`;
      
      // Format address
      const stateAddress = [data.address1, data.address2].filter(Boolean).join(', ');
      const stateCityStateZip = [data.city, data.state, data.zipCode].filter(Boolean).join(', ');
      if (stateAddress || stateCityStateZip) {
        formattedData += `Address: ${stateAddress}${stateAddress && stateCityStateZip ? ', ' : ''}${stateCityStateZip}\n`;
      }
      
      if (data.issueDate) formattedData += `Issue Date: ${data.issueDate}\n`;
      if (data.expirationDate) formattedData += `Expiration Date: ${data.expirationDate}\n`;
      break;
  }
  
  return formattedData;
}

// Function to retrieve all identification documents for a user
async function getUserIdentificationDocuments(userId: number) {
  // Get all identification documents for the user
  const idDocs = await db
    .select()
    .from(credentialDocuments)
    .where(and(
      eq(credentialDocuments.uploaded_by, userId),
      inArray(credentialDocuments.document_type, ['driver_lic', 'passport', 'military_id', 'state_id'])
    ))
    .orderBy(desc(credentialDocuments.created_at));
  
  return idDocs;
}

export async function processDocument(documentId: number, documentBuffer: Buffer, originalFileName: string, documentType: string): Promise<void> {
  const processingMetadata = {
    startTime: new Date().toISOString(),
    status: 'processing' as const
  };

  try {
    // First fetch the document details from the database
    const document = await db.query.credentialDocuments.findFirst({
      where: eq(credentialDocuments.id, documentId)
    });

    if (!document) {
      throw new Error(`Document not found: ${documentId}`);
    }

    // Process based on document type
    let extractedData;
    const mimeType = getMimeType(originalFileName);
    console.log(`Processing document type: ${documentType}, MIME type: ${mimeType}`);

    // Handle different types of identification documents
    switch(documentType) {
      case 'driver_lic':
        extractedData = await processDriverLicense(documentBuffer, mimeType, documentType);
        console.log('Driver\'s license data extracted:', extractedData);
        break;
      case 'passport':
        extractedData = await processPassport(documentBuffer, mimeType, documentType);
        console.log('Raw passport data:', extractedData);
        // Ensure metadata structure matches driver's license
        extractedData = {
          ...extractedData,
          processingStatus: 'completed',
          documentType: 'passport'
        };
        console.log('Final passport data structure:', extractedData);
        break;
      case 'state_id':
        extractedData = await processStateId(documentBuffer, mimeType, documentType);
        console.log('State ID data extracted:', extractedData);
        break;
      case 'military_id':
        extractedData = await processMilitaryId(documentBuffer, mimeType, documentType);
        console.log('Military ID data extracted:', extractedData);
        break;
      case 'cv':
        // Get the CV data from OpenAI's GPT
        let gptResponse = await processCV(documentBuffer);
        console.log('CV data extracted (length):', gptResponse?.length || 0);
        
        // After getting the CV data, check if there are identification documents
        // and add their data to the Identification section
        try {
          const userId = document.uploaded_by;
          const idDocs = await getUserIdentificationDocuments(userId);
          
          if (idDocs.length > 0) {
            console.log(`Found ${idDocs.length} identification documents for user ${userId}`);
            
            // Create a consolidated identification section
            let idSection = "";
            
            for (const doc of idDocs) {
              if (doc.metadata?.extractedData) {
                const formattedData = await formatIdentificationData(
                  doc.document_type,
                  doc.metadata.extractedData
                );
                
                if (formattedData) {
                  idSection += `${doc.document_type.toUpperCase()} Information:\n${formattedData}\n`;
                }
              }
            }
            
            // If we have identification data, add it to the CV
            if (idSection) {
              // Check if there's already an Identification section in the GPT response
              if (gptResponse && !gptResponse.includes("Identification:")) {
                // Add the Identification section at the beginning
                gptResponse = `Identification:\n${idSection}\n\n${gptResponse}`;
              } else if (gptResponse) {
                // Replace the existing Identification section
                const parts = gptResponse.split(/Identification\s*:/);
                if (parts.length > 1) {
                  // Find the end of the Identification section
                  const restParts = parts[1].split(/\n\n[A-Za-z]+\s*:/);
                  // Reconstruct the GPT response with the new Identification section
                  gptResponse = `Identification:\n${idSection}\n\n${parts[0]}${restParts.slice(1).join('\n\n')}`;
                }
              }
            }
          }
        } catch (error) {
          console.error('Error adding identification data to CV:', error);
          // Continue with the original GPT response if there's an error
        }
        
        // For CV documents, the extracted data is the GPT response text
        // Store it directly in extractedData, not in a nested structure
        extractedData = gptResponse;
        break;
      default:
        extractedData = {
          documentType,
          status: 'stored',
          timestamp: new Date().toISOString()
        };
        console.log('Default document processing:', extractedData);
    }

    // Get the current document to preserve existing metadata
    const currentDocument = await db.query.credentialDocuments.findFirst({
      where: eq(credentialDocuments.id, documentId)
    });

    if (!currentDocument) {
      throw new Error(`Document not found with ID: ${documentId}`);
    }

    // Prepare the updated metadata while preserving existing fields
    const updatedMetadata = {
      ...currentDocument.metadata,
      processingStatus: 'completed',
      extractedData,
      processingMetadata: {
        ...processingMetadata,
        endTime: new Date().toISOString()
      }
    };

    console.log('Updating document record with metadata:', updatedMetadata);

    // Update the document with the preserved and new metadata
    await db.update(credentialDocuments)
      .set({
        metadata: updatedMetadata,
        updated_at: new Date(),
      })
      .where(eq(credentialDocuments.id, documentId));

  } catch (error) {
    console.error('Error processing document:', error);

    await db.update(credentialDocuments)
      .set({
        metadata: {
          processingStatus: 'failed',
          error: error instanceof Error ? error.message : String(error),
          processingMetadata: {
            ...processingMetadata,
            endTime: new Date().toISOString()
          }
        },
        updated_at: new Date(),
      })
      .where(eq(credentialDocuments.id, documentId));

    throw error;
  }
}

function getMimeType(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'bmp': 'image/bmp',
    'tiff': 'image/tiff',
    'pdf': 'application/pdf',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  };
  return mimeTypes[extension || ''] || 'application/octet-stream';
}