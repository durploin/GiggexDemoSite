import { DocumentField } from "@azure/ai-form-recognizer";
import OpenAI from "openai";

export interface CVData {
  personalInfo: {
    name: string;
    email: string;
    phone: string;
    location: string;
  };
  education: Array<{
    degree: string;
    institution: string;
    year: string;
  }>;
  workExperience: Array<{
    title: string;
    company: string;
    duration: string;
    responsibilities: string[];
  }>;
  skills: string[];
  certifications: string[];
  publications: string[];
  presentations: string[];
  researchExperience: Array<{
    title: string;
    duration: string;
    description: string;
    supervisor: string;
    institution: string;
  }>;
  honorsAndDistinctions: Array<{
    title: string;
    organization: string;
    year: string;
  }>;
  otherSections: {
    [customHeading: string]: string[];
  };
}

if (!process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT || !process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY) {
  throw new Error("Azure Document Intelligence credentials are not configured");
}

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OpenAI API key is not configured");
}

const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT.replace(/\/$/, '');
const apiKey = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function processCV(documentBuffer: Buffer): Promise<CVData | null> {
  try {
    // Call Azure Document Intelligence REST API for layout extraction
    const analyzeUrl = `${endpoint}/documentintelligence/documentModels/prebuilt-layout:analyze?api-version=2024-11-30&stringIndexType=utf16CodeUnit`;

    console.log('Calling Azure Document Intelligence API...');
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

    // Initialize array to store text from each page
    let documentText = '';

    if (result.analyzeResult) {
      // Extract text from all available content sources
      const contentSources = [
        // Main content
        result.analyzeResult.content,

        // Paragraphs
        ...(result.analyzeResult.paragraphs || []).map((p: any) => p.content),

        // Tables
        ...(result.analyzeResult.tables || []).map((table: any) => 
          (table.cells || []).map((cell: any) => cell.content).join(' | ')
        ),

        // Spans from each page
        ...(result.analyzeResult.pages || []).flatMap((page: any) => 
          (page.spans || []).map((span: any) => span.content)
        ),

        // Lines from each page
        ...(result.analyzeResult.pages || []).flatMap((page: any) => 
          (page.lines || []).map((line: any) => line.content)
        ),

        // Headers and footers
        ...(result.analyzeResult.styles || [])
          .filter((style: any) => style.isHeader || style.isFooter)
          .map((style: any) => style.content)
      ];

      // Filter out nulls and combine all content
      documentText = contentSources
        .filter(Boolean)
        .join('\n\n');

      // Log extraction details
      console.log('Document Analysis Stats:');
      console.log('Total pages found:', result.analyzeResult.pages?.length || 0);
      console.log('Paragraphs found:', result.analyzeResult.paragraphs?.length || 0);
      console.log('Tables found:', result.analyzeResult.tables?.length || 0);
      console.log('Total extracted text length:', documentText.length);
      console.log('Content sample (first 200 chars):', documentText.substring(0, 200));
    }

    try {
      const chatResponse = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a professional CV parser. Extract and structure the provided CV text into JSON format. Account for variations in headings and unlabeled sections by inferring their content based on context. Use the following exact keys:

{
  "personalInfo": {
    "name": "full name",
    "email": "email address",
    "phone": "phone number",
    "location": "complete address"
  },
  "education": [
    {
      "degree": "degree name",
      "institution": "institution name",
      "year": "year or date range"
    }
  ],
  "certifications": ["certification with date"],
  "publications": ["complete publication citation"],
  "presentations": ["presentation with date and venue"],
  "researchExperience": [
    {
      "title": "research title",
      "duration": "time period", 
      "description": "project description",
      "supervisor": "supervisor name",
      "institution": "institution name"
    }
  ],
  "honorsAndDistinctions": [
    {
      "title": "honor/award name",
      "organization": "organization name", 
      "year": "year received"
    }
  ],
  "otherSections": {
    "customHeading": ["Extracted text under this heading"]
  }
}

Instructions:
1. Map similar headings or content to the correct key. For example:
   - "Honors and Distinctions", "Awards", and "Achievements" should all map to honorsAndDistinctions.
   - Unlabeled sections containing personal contact details should map to personalInfo.
   - Variations like "Training", "Certifications and Licenses" should map to certifications.

2. Infer content based on context. If the heading is ambiguous or missing, use the content to determine the appropriate category.

3. For unknown headings or sections that don't fit the provided keys, include them under otherSections and preserve the original heading as a key.

4. Preserve the exact text from the document without summarizing or rewriting.

5. If any field is missing, return an empty string or array (e.g., "honorsAndDistinctions": []).`
          },
          {
            role: "user",
            content: `Parse this complete CV:\n\n${documentText}`
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 4000
      });

      if (!chatResponse.choices[0].message.content) {
        throw new Error('No content in GPT response');
      }

      // Parse the GPT response
      const parsedCV = JSON.parse(chatResponse.choices[0].message.content);

      // Debug log the raw parsed data
      console.log('Raw GPT Response:', JSON.stringify(parsedCV, null, 2));

      // Direct mapping since we specified the exact structure in the prompt
      return parsedCV as CVData;

    } catch (error) {
      console.error('Error processing CV data:', error);
      throw new Error(`Failed to process CV data: ${error instanceof Error ? error.message : String(error)}`);
    }
  } catch (error) {
    console.error('Error in processCV:', error);
    throw error;
  }
}