import fetch from 'node-fetch';
import { DocumentField } from "@azure/ai-form-recognizer";

export interface PassportData {
  documentNumber: string;
  passportNumber: string;
  firstName: string;
  lastName: string;
  middleName: string;
  dateOfBirth: string;
  nationality: string;
  issuingCountry: string;
  sex: string;
  issueDate: string;
  expirationDate: string;
}

// Allowed file types for passport
export const ALLOWED_PASSPORT_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
  'image/jpeg',
  'image/png'
];

export function validatePassportFile(mimeType: string, documentType: string): { isValid: boolean; error?: string } {
  if (documentType !== 'passport') {
    return {
      isValid: false,
      error: "Invalid document type. Expected 'passport'"
    };
  }

  if (!ALLOWED_PASSPORT_TYPES.includes(mimeType)) {
    return {
      isValid: false,
      error: "Invalid file type. Passport must be PDF, DOCX, JPEG, or PNG"
    };
  }

  return { isValid: true };
}

if (!process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT || !process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY) {
  throw new Error("Azure Document Intelligence credentials are not configured");
}

const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT.replace(/\/$/, '');
const apiKey = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

function formatName(name: string): string {
  if (!name) return '';
  return name.split('\n')[0].trim().split(' ').map(part => 
    part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
  ).join(' ');
}

export async function processPassport(documentBuffer: Buffer, mimeType: string, documentType: string): Promise<PassportData> {
  const validation = validatePassportFile(mimeType, documentType);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  const analyzeUrl = `${endpoint}/documentintelligence/documentModels/prebuilt-idDocument:analyze?api-version=2024-11-30&stringIndexType=utf16CodeUnit&idDocumentType=passport`;

  console.log('Calling Azure Document Intelligence with URL:', analyzeUrl);

  const response = await fetch(analyzeUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'Ocp-Apim-Subscription-Key': apiKey
    },
    body: documentBuffer
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Document Intelligence API error:', {
      status: response.status,
      statusText: response.statusText,
      error: errorText
    });
    throw new Error(`Document Intelligence API error: ${response.status} ${response.statusText} - ${errorText}`);
  }

  const operationLocation = response.headers.get('Operation-Location');
  if (!operationLocation) {
    throw new Error('Operation-Location header not found in response');
  }

  let result: any;
  while (true) {
    const pollResponse = await fetch(operationLocation, {
      headers: {
        'Ocp-Apim-Subscription-Key': apiKey
      }
    });

    if (!pollResponse.ok) {
      throw new Error(`Polling error: ${pollResponse.status} ${pollResponse.statusText}`);
    }

    result = await pollResponse.json();
    if (result.status === 'succeeded' || result.status === 'failed') {
      break;
    }

    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  if (result.status === 'failed') {
    throw new Error(`Analysis failed: ${result.error?.message || 'Unknown error'}`);
  }

  console.log('Azure Document Intelligence raw response:', JSON.stringify(result, null, 2));

  const documents = result.analyzeResult?.documents;
  if (!documents || documents.length === 0) {
    throw new Error('No documents found in analysis result');
  }

  const doc = documents[0];
  console.log('Document type returned:', doc.docType);

  if (doc.docType !== "idDocument.passport") {
    console.error('Invalid document type returned:', doc.docType);
    throw new Error('Document was not recognized as a passport');
  }

  const fields = doc.fields;
  console.log('Extracted fields from Azure:', fields);

  // Map fields from Azure's response to our PassportData structure
  const extractedData: PassportData = {
    documentNumber: fields.DocumentNumber?.content || '',
    passportNumber: fields.PassportNumber?.content || fields.DocumentNumber?.content || '',
    firstName: formatName(fields.FirstName?.content || ''),
    lastName: formatName(fields.LastName?.content || ''),
    middleName: formatName(fields.MiddleName?.content || ''),
    dateOfBirth: fields.DateOfBirth?.content || '',
    nationality: fields.Nationality?.content || '',
    issuingCountry: fields.Country?.content || '',
    sex: fields.Sex?.content || '',
    issueDate: fields.DateOfIssue?.content || '',
    expirationDate: fields.ExpirationDate?.content || ''
  };

  console.log('Mapped passport data:', extractedData);
  return extractedData;
}