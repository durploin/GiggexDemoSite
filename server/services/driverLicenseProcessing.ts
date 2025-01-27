import { DocumentField } from "@azure/ai-form-recognizer";

export interface DriverLicenseData {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  documentNumber: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
  issueDate: string;
  height: string;
  weight: string;
}

// Allowed file types for driver's license
export const ALLOWED_DRIVER_LICENSE_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
  'image/jpeg',
  'image/png'
];

export function validateDriverLicenseFile(mimeType: string, documentType: string): { isValid: boolean; error?: string } {
  // Validate document type code
  if (documentType !== 'driver_lic') {
    return {
      isValid: false,
      error: "Invalid document type. Expected 'driver_lic'"
    };
  }

  // Validate mime type
  if (!ALLOWED_DRIVER_LICENSE_TYPES.includes(mimeType)) {
    return {
      isValid: false,
      error: "Invalid file type. Driver's license must be PDF, DOCX, JPEG, or PNG"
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
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

function parseAddress(addressString: string): { street: string; city: string; state: string; zipCode: string } {
  // Initialize default values
  const result = {
    street: '',
    city: '',
    state: '',
    zipCode: ''
  };

  if (!addressString) return result;

  // Split the address into lines
  const lines = addressString.split('\n').map(line => line.trim());

  // First line is typically the street address
  if (lines.length > 0) {
    result.street = lines[0];
  }

  // Second line typically contains city, state, and zip
  if (lines.length > 1) {
    const cityStateLine = lines[1];
    const matches = cityStateLine.match(/([^,]+),\s*([A-Z]{2})\s*(\d{5}(?:-\d{4})?)?/);

    if (matches) {
      result.city = matches[1].trim();
      result.state = matches[2];
      result.zipCode = matches[3] || '';
    } else {
      // If the regular expression doesn't match, try to parse the best we can
      const parts = cityStateLine.split(',').map(part => part.trim());
      if (parts.length >= 2) {
        result.city = parts[0];
        const stateZip = parts[1].trim().split(' ');
        result.state = stateZip[0] || '';
        result.zipCode = stateZip[1] || '';
      }
    }
  }

  return result;
}

export async function processDriverLicense(documentBuffer: Buffer, mimeType: string, documentType: string): Promise<DriverLicenseData | null> {
  // Validate the file first
  const validation = validateDriverLicenseFile(mimeType, documentType);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  // Call Azure Document Intelligence REST API
  const analyzeUrl = `${endpoint}/documentintelligence/documentModels/prebuilt-idDocument:analyze?api-version=2024-11-30&stringIndexType=utf16CodeUnit`;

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

  // Poll until analysis is complete
  let result;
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

  const documents = result.analyzeResult?.documents;
  if (!documents || documents.length === 0) {
    return null;
  }

  const doc = documents[0];
  if (doc.docType !== "idDocument.driverLicense") {
    return null;
  }

  const fields = doc.fields;

  // Split first name if it contains a space
  const firstNameParts = (fields.FirstName?.content || '').split(' ');
  const firstName = formatName(firstNameParts[0] || '');
  const middleName = firstNameParts[1] ? formatName(firstNameParts[1]) : '';
  const lastName = formatName(fields.LastName?.content || '');

  // Parse address components
  const addressParts = parseAddress(fields.Address?.content || '');

  return {
    firstName,
    middleName,
    lastName,
    dateOfBirth: fields.DateOfBirth?.content || '',
    documentNumber: fields.DocumentNumber?.content || '',
    streetAddress: addressParts.street,
    city: addressParts.city,
    state: addressParts.state,
    zipCode: addressParts.zipCode,
    issueDate: fields.DateOfIssue?.content || '',
    height: fields.Height?.content || '',
    weight: fields.Weight?.content || ''
  };
}