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

if (!process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT || !process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY) {
  throw new Error("Azure Document Intelligence credentials are not configured");
}

const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT.replace(/\/$/, '');
const apiKey = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

function parseFullName(rawFirstName: string): { firstName: string; middleName: string; } {
  const parts = (rawFirstName || '').trim().split(/\s+/);

  // If we have multiple parts in the first name field, the first part is the first name
  // and the rest is the middle name
  if (parts.length > 1) {
    return {
      firstName: parts[0],
      middleName: parts.slice(1).join(' ')
    };
  }

  return {
    firstName: parts[0] || '',
    middleName: ''
  };
}

export async function processDriverLicense(documentBuffer: Buffer): Promise<DriverLicenseData | null> {
  // Call Azure Document Intelligence REST API
  const analyzeUrl = `${endpoint}/documentintelligence/documentModels/prebuilt-idDocument:analyze?api-version=2024-11-30&stringIndexType=utf16CodeUnit`;
  console.log('Calling Document Intelligence API:', analyzeUrl);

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

  // Log the extracted fields for debugging
  console.log('Extracted fields:', JSON.stringify(fields, null, 2));

  // Parse the compound first name from Azure
  const { firstName, middleName } = parseFullName(fields.FirstName?.content || '');

  // Return the structured data
  return {
    firstName,
    middleName,
    lastName: fields.LastName?.content || '',
    dateOfBirth: fields.DateOfBirth?.content || 'N/A',
    documentNumber: fields.DocumentNumber?.content || 'N/A',
    address: fields.Address?.content || 'N/A',
    city: fields.AddressCity?.content || 'N/A',
    state: fields.AddressState?.content || 'N/A',
    zipCode: fields.AddressPostalCode?.content || 'N/A',
    issueDate: fields.DateOfIssue?.content || 'N/A',
    height: fields.Height?.content || 'N/A',
    weight: fields.Weight?.content || 'N/A'
  };
}