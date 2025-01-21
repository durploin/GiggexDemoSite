import { AzureKeyCredential, DocumentAnalysisClient } from "@azure/ai-form-recognizer";

if (!process.env.AZURE_FORM_RECOGNIZER_ENDPOINT || !process.env.AZURE_FORM_RECOGNIZER_KEY) {
  throw new Error("Azure Form Recognizer credentials are not configured");
}

const client = new DocumentAnalysisClient(
  process.env.AZURE_FORM_RECOGNIZER_ENDPOINT,
  new AzureKeyCredential(process.env.AZURE_FORM_RECOGNIZER_KEY)
);

// Previous sophisticated Azure Cognitive Services integration
export async function analyzeDocument(buffer: Buffer): Promise<AnalysisResult> {
  const poller = await client.beginAnalyzeDocument(
    "prebuilt-document",
    buffer,
    {
      // Advanced analysis options
      pages: "1-",
      features: {
        entities: true,
        keyPhrases: true,
        languages: true,
        extractHandwrittenText: true
      }
    }
  );

  const result = await poller.pollUntilDone();
  
  // Advanced metadata extraction
  const metadata = {
    documentType: result.documentType,
    confidence: result.confidence,
    entities: result.entities.map(e => ({
      category: e.category,
      text: e.text,
      confidence: e.confidence
    })),
    languages: result.languages.map(l => ({
      name: l.name,
      confidence: l.confidence
    }))
  };

  // Sophisticated credential verification
  const verificationResult = await verifyCredentialDocument(result, metadata);
  
  return {
    metadata,
    verification: verificationResult,
    extractedText: result.content,
    confidence: result.confidence,
    status: 'analyzed'
  };
}

async function verifyCredentialDocument(result: any, metadata: any) {
  // Enhanced verification logic
  const confidence = result.confidence || 0;
  const issues: string[] = [];

  // Check document quality
  if (confidence < 0.8) {
    issues.push("Document quality is too low for reliable analysis");
  }

  // Verify document type
  const knownDocumentTypes = ['license', 'certification', 'diploma', 'transcript'];
  if (!knownDocumentTypes.includes(metadata.documentType.toLowerCase())) {
    issues.push("Unknown document type");
  }

  // Check for required fields
  const requiredFields = ['name', 'date', 'authority'];
  const missingFields = requiredFields.filter(field => 
    !result.fields || !result.fields[field] || result.fields[field].confidence < 0.9
  );

  if (missingFields.length > 0) {
    issues.push(`Missing required fields: ${missingFields.join(', ')}`);
  }

  // Overall verification status
  let status: 'verified' | 'unverified' | 'requires_review' = 'unverified';
  if (confidence >= 0.9 && issues.length === 0) {
    status = 'verified';
  } else if (confidence >= 0.7 && issues.length <= 2) {
    status = 'requires_review';
  }

  return {
    status,
    confidence,
    issues: issues.length > 0 ? issues : undefined
  };
}

export interface AnalysisResult {
  metadata: {
    documentType: string;
    confidence: number;
    entities: Array<{
      category: string;
      text: string;
      confidence: number;
    }>;
    languages: Array<{
      name: string;
      confidence: number;
    }>;
  };
  verification: {
    status: 'verified' | 'unverified' | 'requires_review';
    confidence: number;
    issues?: string[];
  };
  extractedText: string;
  confidence: number;
  status: 'pending' | 'analyzing' | 'analyzed' | 'failed';
}
