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

function formatName(name: string): string {
  return name.toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function parseFullName(firstName: string, lastName: string): { firstName: string, middleName: string, lastName: string } {
  // Format the names first
  const firstNameParts = (firstName || '').trim().split(/\s+/);
  const formattedLastName = formatName(lastName || '');

  // If the first name contains multiple parts, use the first part as firstName
  // and the rest as middleName
  if (firstNameParts.length > 1) {
    return {
      firstName: formatName(firstNameParts[0]),
      middleName: formatName(firstNameParts.slice(1).join(' ')),
      lastName: formattedLastName
    };
  }

  return {
    firstName: formatName(firstNameParts[0] || ''),
    middleName: '',
    lastName: formattedLastName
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

  // Parse and format the names
  const { firstName, middleName, lastName } = parseFullName(
    fields.FirstName?.content || '',
    fields.LastName?.content || ''
  );

  console.log('Successfully parsed name:', { firstName, middleName, lastName });

  return {
    firstName,
    middleName,
    lastName,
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