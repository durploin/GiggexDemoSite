import { DocumentField } from "@azure/ai-form-recognizer";

export interface DriverLicenseData {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  documentNumber: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  issueDate: string;
  height: string;
  weight: string;
}

// Define allowed MIME types for driver's license
const ALLOWED_MIME_TYPES = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png']
};

if (!process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT || !process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY) {
  throw new Error("Azure Document Intelligence credentials are not configured");
}

const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT.replace(/\/$/, '');
const apiKey = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

function formatName(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

export function validateDriverLicenseFile(mimeType: string): boolean {
  return Object.keys(ALLOWED_MIME_TYPES).includes(mimeType);
}

export async function processDriverLicense(documentBuffer: Buffer, mimeType?: string): Promise<DriverLicenseData | null> {
  console.log('Starting driver license processing...');

  // Validate MIME type if provided
  if (mimeType && !validateDriverLicenseFile(mimeType)) {
    throw new Error(`Unsupported file format. Allowed formats: PDF, DOCX, JPEG, PNG. Got: ${mimeType}`);
  }

  // Call Azure Document Intelligence REST API
  const analyzeUrl = `${endpoint}/documentintelligence/documentModels/prebuilt-idDocument:analyze?api-version=2024-11-30&stringIndexType=utf16CodeUnit`;

  try {
    console.log('Sending document to Azure Document Intelligence API...');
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

    console.log('Document submitted successfully, polling for results...');

    // Poll until analysis is complete
    let result;
    let attempts = 0;
    const maxAttempts = 60; // 1 minute timeout (1 sec interval * 60)

    while (attempts < maxAttempts) {
      attempts++;

      const pollResponse = await fetch(operationLocation, {
        headers: {
          'Ocp-Apim-Subscription-Key': apiKey
        }
      });

      if (!pollResponse.ok) {
        throw new Error(`Polling error: ${pollResponse.status} ${pollResponse.statusText}`);
      }

      result = await pollResponse.json();
      console.log(`Polling attempt ${attempts}, status: ${result.status}`);

      if (result.status === 'succeeded' || result.status === 'failed') {
        break;
      }

      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (result.status === 'failed') {
      throw new Error(`Analysis failed: ${result.error?.message || 'Unknown error'}`);
    }

    if (attempts >= maxAttempts) {
      throw new Error('Document processing timed out');
    }

    console.log('Document analysis completed successfully');

    const documents = result.analyzeResult?.documents;
    if (!documents || documents.length === 0) {
      console.log('No documents found in analysis result');
      return null;
    }

    const doc = documents[0];
    if (doc.docType !== "idDocument.driverLicense") {
      console.log(`Unexpected document type: ${doc.docType}`);
      return null;
    }

    const fields = doc.fields;
    console.log('Extracted fields:', Object.keys(fields));

    // Split first name if it contains a space
    const firstNameParts = (fields.FirstName?.content || '').split(' ');
    const firstName = formatName(firstNameParts[0] || '');
    const middleName = firstNameParts[1] ? formatName(firstNameParts[1]) : '';
    const lastName = formatName(fields.LastName?.content || '');

    const extractedData = {
      firstName,
      middleName,
      lastName,
      dateOfBirth: fields.DateOfBirth?.content || '',
      documentNumber: fields.DocumentNumber?.content || '',
      address: fields.Address?.content || '',
      city: fields.AddressCity?.content || '',
      state: fields.AddressState?.content || '',
      zipCode: fields.AddressPostalCode?.content || '',
      issueDate: fields.DateOfIssue?.content || '',
      height: fields.Height?.content || '',
      weight: fields.Weight?.content || ''
    };

    console.log('Successfully extracted driver license data');
    return extractedData;

  } catch (error) {
    console.error('Error processing driver license:', error);
    throw error;
  }
}