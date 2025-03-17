import fetch from 'node-fetch';
import { DocumentField } from "@azure/ai-form-recognizer";

export interface PassportData {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  documentNumber: string;
  passportNumber: string;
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

function getFieldValue(fields: any, fieldName: string): string {
  const field = fields[fieldName];
  if (!field) return '';

  // Handle different value types based on field
  if (field.value_string) return field.value_string;
  if (field.value_date) return field.value_date;
  if (field.content) return field.content;

  return '';
}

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

  if (!process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT || !process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY) {
    throw new Error("Azure Document Intelligence credentials are not configured");
  }

  const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT.replace(/\/$/, '');
  const apiKey = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

  // Call Azure Document Intelligence REST API
  const analyzeUrl = `${endpoint}/documentintelligence/documentModels/prebuilt-idDocument:analyze?api-version=2024-11-30&stringIndexType=utf16CodeUnit`;

  console.log('Making Azure Document Intelligence request:', {
    url: analyzeUrl,
    contentType: mimeType,
    documentType,
    bufferLength: documentBuffer.length
  });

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

  console.log('Got operation location:', operationLocation);

  // Poll until analysis is complete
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
    console.log('Poll response:', JSON.stringify(result, null, 2));

    if (result.status === 'succeeded' || result.status === 'failed') {
      break;
    }

    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  if (result.status === 'failed') {
    throw new Error(`Analysis failed: ${result.error?.message || 'Unknown error'}`);
  }

  const documents = result.analyzeResult?.documents;
  if (!documents || documents.length === 0) {
    throw new Error('No documents found in analysis result');
  }

  const doc = documents[0];
  console.log('Raw document data:', JSON.stringify(doc, null, 2));
  console.log('Document type returned:', doc.docType);

  if (!doc.docType.includes('passport')) {
    console.error('Invalid document type returned:', doc.docType);
    throw new Error('Document was not recognized as a passport');
  }

  const fields = doc.fields;
  console.log('Extracted fields from Azure:', JSON.stringify(fields, null, 2));

  // Updated field mapping to match sample code structure
  const extractedData: PassportData = {
    firstName: formatName(getFieldValue(fields, 'FirstName')),
    middleName: formatName(getFieldValue(fields, 'MiddleName')),
    lastName: formatName(getFieldValue(fields, 'LastName')),
    dateOfBirth: getFieldValue(fields, 'DateOfBirth'),
    documentNumber: getFieldValue(fields, 'DocumentNumber'),
    passportNumber: getFieldValue(fields, 'PassportNumber') || getFieldValue(fields, 'DocumentNumber'),
    nationality: getFieldValue(fields, 'Nationality'),
    issuingCountry: getFieldValue(fields, 'Country'),
    sex: getFieldValue(fields, 'Sex'),
    issueDate: getFieldValue(fields, 'DateOfIssue'),
    expirationDate: getFieldValue(fields, 'DateOfExpiration')
  };

  console.log('Final extracted passport data:', extractedData);
  return extractedData;
}