import { db } from "@db";
import { credentialDocuments } from "@db/schema";
import { eq, and, inArray, desc } from "drizzle-orm";
import { processDriverLicense } from "./driverLicenseProcessing";
import { processPassport } from "./passportProcessing";
import { processStateId } from "./stateIdProcessing";
import { processMilitaryId } from "./militaryIdProcessing";
import { processCV } from "./CVProcessing";
import { uploadDocument, uploadThumbnail, generateSasUrl } from './azure-storage';
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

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

    // Handle different types of documents with intelligent extraction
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
      case 'transcript':
      case 'diploma':
      case 'certificate':
        extractedData = await processEducationDocument(documentBuffer, mimeType, documentType);
        console.log('Education document data extracted:', extractedData);
        break;
      case 'license':
      case 'certification':
        extractedData = await processCredentialDocument(documentBuffer, mimeType, documentType);
        console.log('Credential document data extracted:', extractedData);
        break;
      case 'vaccination':
      case 'immunization':
      case 'health_record':
        extractedData = await processHealthDocument(documentBuffer, mimeType, documentType);
        console.log('Health document data extracted:', extractedData);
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
        // For any other document type, attempt generic document extraction
        extractedData = await processGenericDocument(documentBuffer, mimeType, documentType);
        console.log('Generic document processing:', extractedData);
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

    // After processing any document, consolidate all user credentials
    await consolidateUserCredentials(document.uploaded_by);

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

// Process education documents (transcripts, diplomas, certificates)
async function processEducationDocument(documentBuffer: Buffer, mimeType: string, documentType: string): Promise<string> {
  try {
    // Extract text from document using Azure Document Intelligence
    const extractedText = await extractTextFromDocument(documentBuffer);
    
    // Use OpenAI to structure the education data
    const prompt = `Extract education information from this document. Focus on:
- Institution name
- Degree/program type
- Major/field of study
- Graduation date
- GPA if available
- Honors/distinctions
- Relevant coursework

Document text:
${extractedText}

Return structured information in this format:
Education:
[Extracted information here]`;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
      max_tokens: 1000
    });

    return response.choices[0]?.message?.content || `Education document processed - ${documentType}`;
  } catch (error) {
    console.error('Error processing education document:', error);
    return `Education document uploaded - ${documentType}`;
  }
}

// Process credential documents (licenses, certifications)
async function processCredentialDocument(documentBuffer: Buffer, mimeType: string, documentType: string): Promise<string> {
  try {
    const extractedText = await extractTextFromDocument(documentBuffer);
    
    const prompt = `Extract credential information from this document. Focus on:
- License/certification name
- License number
- Issuing authority/organization
- Issue date
- Expiration date
- State/jurisdiction
- Status (active/inactive)
- Any restrictions or endorsements

Document text:
${extractedText}

Return structured information in this format:
Licenses:
[Extracted information here]`;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
      max_tokens: 1000
    });

    return response.choices[0]?.message?.content || `Credential document processed - ${documentType}`;
  } catch (error) {
    console.error('Error processing credential document:', error);
    return `Credential document uploaded - ${documentType}`;
  }
}

// Process health documents (vaccinations, immunizations, health records)
async function processHealthDocument(documentBuffer: Buffer, mimeType: string, documentType: string): Promise<string> {
  try {
    const extractedText = await extractTextFromDocument(documentBuffer);
    
    const prompt = `Extract health/vaccination information from this document. Focus on:
- Vaccine name
- Date administered
- Healthcare provider
- Lot number
- Next due date
- Health clearance status

Document text:
${extractedText}

Return structured information in this format:
Screening and Health:
[Extracted information here]`;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
      max_tokens: 1000
    });

    return response.choices[0]?.message?.content || `Health document processed - ${documentType}`;
  } catch (error) {
    console.error('Error processing health document:', error);
    return `Health document uploaded - ${documentType}`;
  }
}

// Process generic documents
async function processGenericDocument(documentBuffer: Buffer, mimeType: string, documentType: string): Promise<string> {
  try {
    const extractedText = await extractTextFromDocument(documentBuffer);
    
    const prompt = `Extract relevant professional information from this document. Categorize into appropriate sections such as:
- Professional Experience
- Certifications
- Skills & Interests
- Additional Qualifications
- Insurance
- Compliance

Document text:
${extractedText}

Return structured information with appropriate section headers.`;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
      max_tokens: 1500
    });

    return response.choices[0]?.message?.content || `Document processed - ${documentType}`;
  } catch (error) {
    console.error('Error processing generic document:', error);
    return `Document uploaded - ${documentType}`;
  }
}

// Helper function to extract text from documents using Azure Document Intelligence
async function extractTextFromDocument(documentBuffer: Buffer): Promise<string> {
  const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT?.replace(/\/$/, '');
  const apiKey = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;
  
  if (!endpoint || !apiKey) {
    throw new Error('Azure Document Intelligence not configured');
  }

  const analyzeUrl = `${endpoint}/documentintelligence/documentModels/prebuilt-layout:analyze?api-version=2024-11-30&stringIndexType=utf16CodeUnit`;

  const response = await fetch(analyzeUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'Ocp-Apim-Subscription-Key': apiKey
    },
    body: documentBuffer
  });

  if (!response.ok) {
    throw new Error(`Document Intelligence API error: ${response.status}`);
  }

  const operationLocation = response.headers.get('Operation-Location');
  if (!operationLocation) {
    throw new Error('Operation-Location header not found');
  }

  // Poll for completion
  let result;
  while (true) {
    const pollResponse = await fetch(operationLocation, {
      headers: { 'Ocp-Apim-Subscription-Key': apiKey }
    });

    result = await pollResponse.json();
    
    if (result.status === 'succeeded') {
      break;
    } else if (result.status === 'failed') {
      throw new Error('Document analysis failed');
    }
    
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // Extract text content
  return result.analyzeResult?.content || '';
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

// Consolidate all user credentials from various document sources
export async function consolidateUserCredentials(userId: number): Promise<void> {
  try {
    console.log(`Consolidating credentials for user ${userId}`);
    
    // Get all processed documents for the user
    const documents = await db
      .select()
      .from(credentialDocuments)
      .where(and(
        eq(credentialDocuments.uploaded_by, userId),
        eq(credentialDocuments.verification_status, 'verified')
      ))
      .orderBy(desc(credentialDocuments.created_at));

    // Group documents by type and collect extracted data
    const consolidatedData: Record<string, string[]> = {
      "Identification": [],
      "Education": [],
      "Licenses": [],
      "Certifications": [],
      "Professional Experience": [],
      "Screening and Health": [],
      "Medical Employment": [],
      "Insurance": [],
      "Teaching": [],
      "Payer Credentials": [],
      "Skills & Interests": [],
      "Compliance": [],
      "Professional Activities": [],
      "Research": [],
      "Additional Qualifications": [],
      "Immigration": []
    };

    for (const doc of documents) {
      if (doc.metadata?.extractedData && doc.metadata.processingStatus === 'completed') {
        const extractedData = doc.metadata.extractedData;
        
        // Handle CV documents (which contain structured multi-section data)
        if (doc.document_type === 'cv' && typeof extractedData === 'string') {
          const sections = parseExtractedSections(extractedData);
          
          // Merge CV sections into consolidatedData
          Object.entries(sections).forEach(([sectionName, lines]) => {
            if (consolidatedData[sectionName] && lines.length > 0) {
              consolidatedData[sectionName] = [
                ...consolidatedData[sectionName],
                ...lines
              ];
            }
          });
        }
        // Handle individual document extractions
        else if (typeof extractedData === 'string') {
          // Skip basic storage metadata
          if (extractedData.includes('"status": "stored"')) {
            return;
          }
          
          // Determine which section this document should go into
          const targetSection = mapDocumentTypeToSection(doc.document_type);
          if (targetSection && consolidatedData[targetSection]) {
            consolidatedData[targetSection].push(extractedData);
          }
        }
      }
    }

    // Remove duplicates and empty sections
    Object.keys(consolidatedData).forEach(section => {
      consolidatedData[section] = [...new Set(consolidatedData[section])].filter(Boolean);
    });

    // Find or create a consolidated CV document to store the unified data
    let consolidatedText = "";
    Object.entries(consolidatedData).forEach(([section, lines]) => {
      if (lines.length > 0) {
        consolidatedText += `${section}:\n${lines.join('\n')}\n\n`;
      }
    });

    // Update the most recent CV document with consolidated data
    const [mostRecentCV] = await db
      .select()
      .from(credentialDocuments)
      .where(and(
        eq(credentialDocuments.uploaded_by, userId),
        eq(credentialDocuments.document_type, 'cv')
      ))
      .orderBy(desc(credentialDocuments.created_at))
      .limit(1);

    if (mostRecentCV && consolidatedText) {
      const updatedMetadata = {
        ...mostRecentCV.metadata,
        consolidatedData: consolidatedText,
        lastConsolidated: new Date().toISOString(),
        extractedData: consolidatedText // Update the main extracted data with consolidated version
      };

      await db.update(credentialDocuments)
        .set({
          metadata: updatedMetadata,
          updated_at: new Date()
        })
        .where(eq(credentialDocuments.id, mostRecentCV.id));

      console.log(`Consolidated credentials updated for user ${userId}`);
    }

  } catch (error) {
    console.error('Error consolidating user credentials:', error);
  }
}

// Parse extracted text into sections
function parseExtractedSections(extractedText: string): Record<string, string[]> {
  const sections: Record<string, string[]> = {};
  
  const predefinedSections = [
    "Identification", "Education", "Licenses", "Certifications",
    "Professional Experience", "Screening and Health", "Medical Employment",
    "Insurance", "Teaching", "Payer Credentials", "Skills & Interests",
    "Compliance", "Professional Activities", "Research", 
    "Additional Qualifications", "Immigration"
  ];
  
  predefinedSections.forEach(section => {
    sections[section] = [];
  });
  
  // Find section positions
  const sectionPositions: {[key: string]: {start: number, end: number}} = {};
  
  predefinedSections.forEach(sectionName => {
    const sectionHeader = `${sectionName}:`;
    const sectionStart = extractedText.indexOf(sectionHeader);
    
    if (sectionStart !== -1) {
      sectionPositions[sectionName] = {
        start: sectionStart,
        end: extractedText.length
      };
    }
  });
  
  // Determine end positions
  const sortedSectionNames = Object.keys(sectionPositions).sort(
    (a, b) => sectionPositions[a].start - sectionPositions[b].start
  );
  
  for (let i = 0; i < sortedSectionNames.length; i++) {
    const currentSection = sortedSectionNames[i];
    const nextSection = sortedSectionNames[i + 1];
    
    if (nextSection) {
      sectionPositions[currentSection].end = sectionPositions[nextSection].start;
    }
  }
  
  // Extract content for each section
  Object.entries(sectionPositions).forEach(([sectionName, {start, end}]) => {
    const sectionHeaderLength = `${sectionName}:`.length;
    const content = extractedText.substring(start + sectionHeaderLength, end).trim();
    sections[sectionName] = content.split('\n').map(line => line.trim()).filter(Boolean);
  });
  
  return sections;
}

// Map document types to credential sections
function mapDocumentTypeToSection(documentType: string): string | null {
  const mapping: Record<string, string> = {
    'driver_lic': 'Identification',
    'passport': 'Identification',
    'state_id': 'Identification',
    'military_id': 'Identification',
    'transcript': 'Education',
    'diploma': 'Education',
    'certificate': 'Education',
    'license': 'Licenses',
    'certification': 'Certifications',
    'vaccination': 'Screening and Health',
    'immunization': 'Screening and Health',
    'health_record': 'Screening and Health'
  };
  
  return mapping[documentType] || 'Additional Qualifications';
}