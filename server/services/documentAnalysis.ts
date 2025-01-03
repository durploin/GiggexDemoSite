import { AzureKeyCredential, DocumentAnalysisClient } from "@azure/ai-form-recognizer";

if (!process.env.AZURE_FORM_RECOGNIZER_ENDPOINT || !process.env.AZURE_FORM_RECOGNIZER_KEY) {
  throw new Error("Azure Form Recognizer credentials are not configured");
}

const client = new DocumentAnalysisClient(
  process.env.AZURE_FORM_RECOGNIZER_ENDPOINT,
  new AzureKeyCredential(process.env.AZURE_FORM_RECOGNIZER_KEY)
);

export async function analyzePage(buffer: Buffer): Promise<{
  content: string;
  confidence: number;
  keyValuePairs: Array<{ key: string; value: string }>;
  dates: string[];
  licenses: string[];
}> {
  try {
    console.log('Starting document analysis with Form Recognizer...');

    const poller = await client.beginAnalyzeDocument(
      "prebuilt-document",
      buffer
    );

    const result = await poller.pollUntilDone();
    console.log('Document analysis completed, processing results...');

    // Extract key information
    const content = result.content || '';
    let confidence = 0;

    // Calculate overall confidence
    if (result.pages && result.pages.length > 0) {
      confidence = result.pages.reduce((sum, page) => sum + (page.confidence || 0), 0) / result.pages.length;
    }

    // Extract key-value pairs
    const keyValuePairs = (result.keyValuePairs || []).map(kvp => ({
      key: kvp.key?.content || '',
      value: kvp.value?.content || ''
    })).filter(pair => pair.key && pair.value);

    // Extract dates using regex patterns
    const dates = extractDates(content);

    // Extract licenses and certifications
    const licenses = extractLicensesAndCertifications(content);

    // Log successful analysis
    console.log('Document analysis processed successfully:', {
      contentLength: content.length,
      confidence,
      keyValuePairsCount: keyValuePairs.length,
      datesFound: dates.length,
      licensesFound: licenses.length
    });

    return {
      content,
      confidence,
      keyValuePairs,
      dates,
      licenses
    };
  } catch (error) {
    console.error('Error analyzing document:', error);
    throw new Error(`Failed to analyze document: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Helper function to extract dates from text
function extractDates(text: string): string[] {
  const datePatterns = [
    /\d{2}\/\d{2}\/\d{4}/g,  // MM/DD/YYYY
    /\d{2}-\d{2}-\d{4}/g,    // MM-DD-YYYY
    /\d{4}-\d{2}-\d{2}/g,    // YYYY-MM-DD
    /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4}/gi,  // Month DD, YYYY
    /\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}/gi     // DD Month YYYY
  ];

  const dates = new Set<string>();
  datePatterns.forEach(pattern => {
    const matches = text.match(pattern);
    if (matches) {
      matches.forEach(match => dates.add(match.trim()));
    }
  });

  return Array.from(dates);
}

// Helper function to extract licenses and certifications
function extractLicensesAndCertifications(text: string): string[] {
  const certPatterns = [
    /(?:RN|LPN|CNA)\s+License(?:\s+Number)?[:.]?\s*([A-Z0-9-]+)/gi,
    /(?:BLS|ACLS|PALS|CCRN|CEN)\s+Certification[:.]?\s*([A-Z0-9-]+)/gi,
    /National\s+Provider\s+Identifier\s*[:#]?\s*(\d{10})/gi,
    /State\s+(?:License|Registration|Certification)(?:\s+Number)?[:.]?\s*([A-Z0-9-]+)/gi,
    /DEA\s+(?:Number|Registration)[:.]?\s*([A-Z0-9]+)/gi,
    /Nursing\s+License\s+Number[:.]?\s*([A-Z0-9-]+)/gi,
    /Certificate\s+Number[:.]?\s*([A-Z0-9-]+)/gi,
    /License\s+Expiration[:.]?\s*([A-Za-z0-9\s,]+)/gi,
    /Board\s+Certification[:.]?\s*([A-Za-z\s-]+)/gi
  ];

  const certs = new Set<string>();
  certPatterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match[0]) {
        certs.add(match[0].trim());
      }
    }
  });

  return Array.from(certs);
}