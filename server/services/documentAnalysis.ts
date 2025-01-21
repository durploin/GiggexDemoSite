import { AzureKeyCredential, DocumentAnalysisClient } from "@azure/ai-form-recognizer";

if (!process.env.AZURE_FORM_RECOGNIZER_ENDPOINT || !process.env.AZURE_FORM_RECOGNIZER_KEY) {
  throw new Error("Azure Form Recognizer credentials are not configured");
}

const client = new DocumentAnalysisClient(
  process.env.AZURE_FORM_RECOGNIZER_ENDPOINT,
  new AzureKeyCredential(process.env.AZURE_FORM_RECOGNIZER_KEY)
);

export interface AnalysisResult {
  content: string;
  textLength: number;
  extractedFields: number;
  datesFound: string[];
  licensesFound: string[];
  keyInformation: Array<{ key: string; value: string }>;
  driversLicense?: DriversLicenseInfo;
  confidence: number;
}

export interface DriversLicenseInfo {
  state?: string;
  licenseNumber?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  dateOfBirth?: string;
  expirationDate?: string;
  issueDate?: string;
  class?: string;
  restrictions?: string;
  sex?: string;
  height?: string;
  eyeColor?: string;
}

export async function analyzeDocument(buffer: Buffer): Promise<AnalysisResult> {
  try {
    console.log('Starting document analysis with Form Recognizer...');

    const poller = await client.beginAnalyzeDocument(
      "prebuilt-document",
      buffer
    );

    const result = await poller.pollUntilDone();
    console.log('Document analysis completed, processing results...');

    // Extract dates using regex patterns
    const dates = extractDates(result.content || '');

    // Extract licenses and certifications
    const licenses = extractLicensesAndCertifications(result.content || '');

    // Process key-value pairs
    const keyValuePairs = (result.keyValuePairs || [])
      .filter(kvp => kvp.key?.content && kvp.value?.content)
      .map(kvp => ({
        key: kvp.key?.content || '',
        value: kvp.value?.content || ''
      }));

    // Calculate overall confidence
    const confidence = result.pages?.reduce((acc, page) => {
      const pageConfidence = page.spans?.[0]?.confidence;
      return acc + (typeof pageConfidence === 'number' ? pageConfidence : 0);
    }, 0) / (result.pages?.length || 1);

    // Try to extract driver's license information
    const driversLicense = extractDriversLicenseInfo(result.content || '', keyValuePairs);

    const analysisResult: AnalysisResult = {
      content: result.content || '',
      textLength: (result.content || '').length,
      extractedFields: keyValuePairs.length,
      datesFound: dates,
      licensesFound: licenses,
      keyInformation: keyValuePairs,
      driversLicense,
      confidence
    };

    // Log successful analysis
    console.log('Document analysis processed successfully:', {
      contentLength: analysisResult.textLength,
      confidence: analysisResult.confidence,
      keyValuePairsCount: analysisResult.keyInformation.length,
      datesFound: analysisResult.datesFound.length,
      licensesFound: analysisResult.licensesFound.length,
      driversLicenseFound: !!analysisResult.driversLicense
    });

    return analysisResult;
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

// Helper function to extract driver's license information
function extractDriversLicenseInfo(text: string, keyValuePairs: Array<{ key: string; value: string }>): DriversLicenseInfo | undefined {
  // Check if the text contains common driver's license indicators
  const isDL = /DRIVER'?S?\s+LIC(?:ENSE)?|DL\s+NO|OPERATOR'?S?\s+LIC(?:ENSE)?/i.test(text);

  if (!isDL) {
    return undefined;
  }

  const info: DriversLicenseInfo = {};

  // Extract state from header (common format)
  const stateMatch = text.match(/(?:^|\n)([A-Z]{2,}(?:\s+[A-Z]+)*?)(?:\s*®?\s*\n|DRIVER)/im);
  if (stateMatch) {
    info.state = stateMatch[1].trim();
  }

  // Extract license number (various formats)
  const dlnPatterns = [
    /(?:DLN|DL(?:\s+NO)?|LICENSE\s+#?)[:.]?\s*([A-Z0-9-]+)/i,
    /\b(?:\d[a-z]|\d{1,2})\s*DLN\s*[:.]?\s*([A-Z0-9-]+)/i,  // Handle numbered prefixes like "4d DLN"
  ];

  for (const pattern of dlnPatterns) {
    const match = text.match(pattern);
    if (match) {
      info.licenseNumber = match[1];
      break;
    }
  }

  // Extract name components
  const namePatterns = [
    /(?:\d+\s+)?([A-Z]+)(?:\s+\d+\s+)([A-Z\s]+)/, // NC format: "1 NELSON 2 LINDSEY ALLAN"
    /(?:NAME|LN,\s*FN)[:.]?\s*([A-Z\s,]+)/i,
    /(\b[A-Z]+,\s+[A-Z\s]+?\b)/
  ];

  for (const pattern of namePatterns) {
    const match = text.match(pattern);
    if (match) {
      if (match[2]) { // NC format
        info.lastName = match[1].trim();
        info.firstName = match[2].trim();
        info.fullName = `${info.lastName}, ${info.firstName}`;
      } else {
        const fullName = match[1].trim();
        info.fullName = fullName;
        const nameParts = fullName.split(/,\s*/);
        if (nameParts.length > 1) {
          info.lastName = nameParts[0].trim();
          info.firstName = nameParts[1].trim();
        } else {
          const parts = fullName.split(/\s+/);
          info.firstName = parts[0];
          info.lastName = parts[parts.length - 1];
        }
      }
      break;
    }
  }

  // Extract address
  const addressPatterns = [
    /(?:\d+\s+)?(\d+[A-Z0-9\s,.-]+(?:ROAD|RD|STREET|ST|AVENUE|AVE|DRIVE|DR|HIGHWAY|HWY|LANE|LN|CIRCLE|CIR|COURT|CT)[A-Z0-9\s,.-]+\d{5}(?:-\d{4})?)/i,
    /(?:ADD?R?(?:ESS)?|STR?E?E?T)[:.]?\s*([A-Z0-9\s,.-]+)/i
  ];

  for (const pattern of addressPatterns) {
    const match = text.match(pattern);
    if (match) {
      info.address = match[1].trim();
      break;
    }
  }

  // Extract dates
  const dobPattern = /(?:DOB|BIRTH|BORN|3\|DOB)[:.]?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/i;
  const dobMatch = text.match(dobPattern);
  if (dobMatch) {
    info.dateOfBirth = dobMatch[1];
  }

  const expPattern = /(?:EXP|EXPIRES?|4b\s+EXP)[:.]?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/i;
  const expMatch = text.match(expPattern);
  if (expMatch) {
    info.expirationDate = expMatch[1];
  }

  const issPattern = /(?:ISS|ISSUED|4a\s+Iss)[:.]?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/i;
  const issMatch = text.match(issPattern);
  if (issMatch) {
    info.issueDate = issMatch[1];
  }

  // Extract additional information
  const classPattern = /(?:CLASS|9\s+CLASS)\s*[:.]?\s*([A-Z0-9]+)/i;
  const classMatch = text.match(classPattern);
  if (classMatch) {
    info.class = classMatch[1];
  }

  const restrPattern = /(?:REST(?:RICTION)?S?|12\s+RESTR)\s*[:.]?\s*([A-Z0-9]+)/i;
  const restrMatch = text.match(restrPattern);
  if (restrMatch) {
    info.restrictions = restrMatch[1];
  }

  const sexPattern = /(?:SEX|15\s+SEX)\s*[:.]?\s*([MF])/i;
  const sexMatch = text.match(sexPattern);
  if (sexMatch) {
    info.sex = sexMatch[1];
  }

  const heightPattern = /(?:HGT|HIGT|16\s+HIGT)\s*[:.]?\s*(\d+'?\s*\d*"?|\d{3}\s*(?:CM)?)/i;
  const heightMatch = text.match(heightPattern);
  if (heightMatch) {
    info.height = heightMatch[1];
  }

  const eyesPattern = /(?:EYES?|18\s+EYES)\s*[:.]?\s*([A-Z]{3})/i;
  const eyesMatch = text.match(eyesPattern);
  if (eyesMatch) {
    info.eyeColor = eyesMatch[1];
  }

  // Check key-value pairs for any missing information
  keyValuePairs.forEach(({ key, value }) => {
    const k = key.toLowerCase();
    if (!info.dateOfBirth && (k.includes('dob') || k.includes('3|dob'))) info.dateOfBirth = value;
    if (!info.expirationDate && (k.includes('exp') || k.includes('4b exp'))) info.expirationDate = value;
    if (!info.issueDate && (k.includes('iss') || k.includes('4a iss'))) info.issueDate = value;
    if (!info.licenseNumber && (k.includes('dl') || k.includes('4d dln'))) info.licenseNumber = value;
    if (!info.class && (k.includes('class') || k.includes('9 class'))) info.class = value;
    if (!info.restrictions && (k.includes('rest') || k.includes('12 restr'))) info.restrictions = value;
  });

  return Object.keys(info).length > 0 ? info : undefined;
}