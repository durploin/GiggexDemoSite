import { FormRecognizerClient, AzureKeyCredential } from "@azure/ai-formrecognizer";

export async function processPassport(documentBuffer: Buffer, mimeType: string, documentType: string) {
  try {
    const formRecognizerClient = new FormRecognizerClient(
      process.env.AZURE_FORM_RECOGNIZER_ENDPOINT || '',
      new AzureKeyCredential(process.env.AZURE_FORM_RECOGNIZER_KEY || '')
    );

    const poller = await formRecognizerClient.beginAnalyzeDocument(
      "prebuilt-idDocument",
      documentBuffer
    );

    const { documents } = await poller.pollUntilDone();

    if (!documents || documents.length === 0) {
      throw new Error("No documents found in the image");
    }

    const doc = documents[0];
    const fields = doc.fields;

    return {
      documentType: 'passport',
      passportNumber: fields.PassportNumber?.value || '',
      firstName: fields.FirstName?.value || '',
      lastName: fields.LastName?.value || '',
      middleName: fields.MiddleName?.value || '',
      dateOfBirth: fields.DateOfBirth?.value || '',
      nationality: fields.Nationality?.value || '',
      issuingCountry: fields.Country?.value || '',
      sex: fields.Sex?.value || '',
      expirationDate: fields.ExpirationDate?.value || '',
      issueDate: fields.IssueDate?.value || '',
      extractedAt: new Date().toISOString()
    };
  } catch (error) {
    console.error('Error processing passport:', error);
    return {
      documentType: 'passport',
      error: error instanceof Error ? error.message : 'Failed to extract passport information',
      timestamp: new Date().toISOString()
    };
  }
}
