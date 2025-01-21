import { AzureKeyCredential, DocumentAnalysisClient, PrebuiltModels } from "@azure/ai-form-recognizer";

if (!process.env.AZURE_FORM_RECOGNIZER_ENDPOINT || !process.env.AZURE_FORM_RECOGNIZER_KEY) {
  throw new Error("Azure Form Recognizer credentials are not configured");
}

const client = new DocumentAnalysisClient(
  process.env.AZURE_FORM_RECOGNIZER_ENDPOINT,
  new AzureKeyCredential(process.env.AZURE_FORM_RECOGNIZER_KEY)
);

export async function analyzeDocument(buffer: Buffer): Promise<AnalysisResult> {
  try {
    const poller = await client.beginAnalyzeDocument(
      PrebuiltModels.PrebuiltDocument,
      buffer,
      {
        pages: ["1-"],
        features: {
          ocrData: true,
          keyValuePairs: true,
          documentClassification: true,
          entities: true,
          styles: true,
          languages: true
        }
      }
    );

    const result = await poller.pollUntilDone();

    // Enhanced metadata extraction
    const metadata = {
      documentType: result.documentType || 'unknown',
      languages: result.languages?.map(l => ({
        languageCode: l.languageCode,
        confidence: l.confidence
      })),
      pageCount: result.pages?.length || 0,
      entities: result.entities?.map(e => ({
        category: e.category,
        subCategory: e.subCategory,
        content: e.content,
        confidence: e.confidence
      }))
    };

    // Enhanced credential verification
    const verificationResult = await verifyCredentialDocument(result, metadata);

    return {
      metadata,
      verification: verificationResult,
      extractedText: result.content,
      confidence: result.confidence || 0,
      status: 'analyzed'
    };
  } catch (error) {
    console.error('Error analyzing document:', error);
    throw new Error(`Document analysis failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function verifyCredentialDocument(result: any, metadata: any) {
  // Enhanced verification logic
  const confidence = result.confidence || 0;
  const issues: string[] = [];

  // Document quality check
  if (confidence < 0.8) {
    issues.push("Document quality is too low for reliable analysis");
  }

  // Document type verification
  const knownDocumentTypes = ['license', 'certification', 'diploma', 'transcript'];
  const detectedType = metadata.documentType?.toLowerCase();
  if (!knownDocumentTypes.includes(detectedType)) {
    issues.push("Unknown document type");
  }

  // Required fields verification
  const requiredFields = ['name', 'date', 'authority'];
  const missingFields = requiredFields.filter(field => {
    const fieldData = result.fields?.[field];
    return !fieldData || fieldData.confidence < 0.9;
  });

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
    issues: issues.length > 0 ? issues : undefined,
    verifiedAt: new Date().toISOString()
  };
}

interface AnalysisResult {
  metadata: {
    documentType: string;
    languages: Array<{
      languageCode: string;
      confidence: number;
    }>;
    pageCount: number;
    entities: Array<{
      category: string;
      subCategory: string;
      content: string;
      confidence: number;
    }>;
  };
  verification: {
    status: 'verified' | 'unverified' | 'requires_review';
    confidence: number;
    issues?: string[];
    verifiedAt: string;
  };
  extractedText: string;
  confidence: number;
  status: 'pending' | 'analyzing' | 'analyzed' | 'failed';
}