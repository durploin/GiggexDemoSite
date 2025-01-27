import { DocumentField } from "@azure/ai-form-recognizer";

export interface DriverLicenseData {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  documentNumber: string;
  address1: string;
  address2: string;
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
  return name.split('\n')[0].trim().split(' ').map(part => 
    part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
  ).join(' ');
}

function parseAddress(addressString: string): { address1: string; address2: string; city: string; state: string; zipCode: string } {
  const result = {
    address1: '',
    address2: '',
    city: '',
    state: '',
    zipCode: ''
  };

  if (!addressString) return result;

  // Split the address into lines and clean them
  const lines = addressString.split('\n').map(line => line.trim()).filter(line => line);

  // Process address lines
  if (lines.length > 0) {
    result.address1 = lines[0];

    // Check if there's a second line before city/state/zip
    if (lines.length > 2) {
      result.address2 = lines[1];
      // Use the last line for city/state/zip
      const cityStateLine = lines[lines.length - 1];
      parseCityStateZip(cityStateLine, result);
    } else if (lines.length === 2) {
      // If only 2 lines, second line is city/state/zip
      parseCityStateZip(lines[1], result);
    }
  }

  return result;
}

function parseCityStateZip(line: string, result: { city: string; state: string; zipCode: string }): void {
  // Try to match "CITY, STATE ZIP" format
  const cityStateZipMatch = line.match(/([^,]+),\s*([A-Z]{2})\s*(\d{5}(?:-\d{4})?)?/);

  if (cityStateZipMatch) {
    result.city = cityStateZipMatch[1].trim();
    result.state = cityStateZipMatch[2];
    result.zipCode = cityStateZipMatch[3] || '';
  } else {
    // If standard format doesn't match, try to parse components
    const parts = line.split(',').map(part => part.trim());
    if (parts.length >= 2) {
      result.city = parts[0];
      const stateZipParts = parts[1].trim().split(/\s+/);
      if (stateZipParts.length >= 1) {
        result.state = stateZipParts[0];
        if (stateZipParts.length >= 2) {
          result.zipCode = stateZipParts[1];
        }
      }
    }
  }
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
  const firstName = formatName(fields.FirstName?.content || '');
  const lastName = formatName(fields.LastName?.content || '');
  const addressParts = parseAddress(fields.Address?.content || '');

  return {
    firstName,
    middleName: '',  // Middle name parsing could be added if needed
    lastName,
    dateOfBirth: fields.DateOfBirth?.content || '',
    documentNumber: fields.DocumentNumber?.content || '',
    address1: addressParts.address1,
    address2: addressParts.address2,
    city: addressParts.city,
    state: addressParts.state,
    zipCode: addressParts.zipCode,
    issueDate: fields.DateOfIssue?.content || '',
    height: fields.Height?.content || '',
    weight: fields.Weight?.content || ''
  };
}