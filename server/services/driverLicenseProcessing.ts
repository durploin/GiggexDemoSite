import { DocumentFields } from "@azure/ai-form-recognizer";

export interface DriverLicenseData {
  firstName: string;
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
  const {
    FirstName,
    LastName,
    DocumentNumber,
    DateOfBirth,
    Address,
    AddressCity,
    AddressState,
    AddressPostalCode,
    DateOfIssue,
    Height,
    Weight
  } = fields;

  return {
    firstName: FirstName?.content || 'N/A',
    lastName: LastName?.content || 'N/A',
    dateOfBirth: DateOfBirth?.content || 'N/A',
    documentNumber: DocumentNumber?.content || 'N/A',
    address: Address?.content || 'N/A',
    city: AddressCity?.content || 'N/A',
    state: AddressState?.content || 'N/A',
    zipCode: AddressPostalCode?.content || 'N/A',
    issueDate: DateOfIssue?.content || 'N/A',
    height: Height?.content || 'N/A',
    weight: Weight?.content || 'N/A'
  };
}