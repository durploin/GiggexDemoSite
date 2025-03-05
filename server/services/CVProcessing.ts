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

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function processCV(documentBuffer: Buffer): Promise<CVData | null> {
  try {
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

    let documentText = '';

    if (result.analyzeResult) {
      const totalPages = result.analyzeResult.pages?.length || 0;
      console.log('Document Analysis Stats:');
      console.log('Total pages found:', totalPages);

      documentText = result.analyzeResult.content || '';

      if (result.analyzeResult.pages) {
        for (let i = 0; i < totalPages; i++) {
          const page = result.analyzeResult.pages[i];
          if (page.lines) {
            const pageContent = page.lines
              .map((line: any) => line.content)
              .join('\n');
            documentText += '\n' + pageContent;
          }
          console.log(`Processed page ${i + 1} of ${totalPages}`);
        }
      }

      console.log('Total extracted text length:', documentText.length);
      console.log('Content sample (first 200 chars):', documentText.substring(0, 200));
    }

    try {
      const chatResponse = await openai.chat.completions.create({
        model: "gpt-4",
        messages: [
          {
            role: "system",
            content: "You are a professional CV parser. Your task is to analyze the provided CV text and extract relevant information into JSON format according to the following structure that matches our medical staffing platform's credential management system:"
          },
          {
            role: "user",
            content: `
{
  "Identification": {
    "firstName": "String",
    "lastName": "String",
    "address1": "String",
    "city": "String",
    "state": "String",
    "zipCode": "String",
    "email": "String",
    "phone": "String"
  },
  "Education": [
    {
      "degree": "String",
      "institution": "String",
      "location": "City, State",
      "year": "YYYY",
      "specialization": "String",
      "type": "String (e.g., Medical School, Residency, Fellowship)"
    }
  ],
  "Licenses": [
    {
      "name": "String",
      "issuingBody": "String",
      "number": "String",
      "issuedDate": "YYYY-MM-DD",
      "expiryDate": "YYYY-MM-DD",
      "status": "Active | Expired"
    }
  ],
  "Certifications": [
    {
      "name": "String",
      "issuingBody": "String",
      "number": "String", 
      "issuedDate": "YYYY-MM-DD",
      "expiryDate": "YYYY-MM-DD",
      "status": "Active | Expired"
    }
  ],
  "Professional Experience": [
    {
      "title": "String",
      "organization": "String",
      "location": "City, State",
      "department": "String",
      "duration": "YYYY-YYYY",
      "responsibilities": ["String"],
      "achievements": ["String"]
    }
  ],
  "Screening and Health": {
    "backgroundCheckStatus": "String",
    "drugScreenStatus": "String",
    "healthCheckStatus": "String"
  },
  "Insurance": {
    "malpracticeInsurance": {
      "provider": "String",
      "policyNumber": "String",
      "coverageAmount": "String",
      "validFrom": "YYYY-MM-DD",
      "validTo": "YYYY-MM-DD"
    }
  },
  "Payer Credentials": {
    "NPI": "String",
    "MedicareID": "String",
    "MedicaidID": "String",
    "DEA": "String"
  },
  "Compliance": {
    "HIPAATraining": {
      "completed": "Boolean",
      "date": "YYYY-MM-DD"
    },
    "OSHACompliance": {
      "completed": "Boolean",
      "date": "YYYY-MM-DD"
    },
    "StateCompliance": {
      "type": "String",
      "status": "Active | Expired",
      "lastUpdated": "YYYY-MM-DD"
    }
  },
  "Research": [
    {
      "title": "String",
      "journal": "String",
      "publicationDate": "YYYY-MM-DD",
      "authors": ["String"],
      "link": "URL"
    }
  ],
  "Immigration": {
    "visaStatus": "String",
    "workAuthorization": {
      "type": "String",
      "number": "String",
      "validFrom": "YYYY-MM-DD",
      "validTo": "YYYY-MM-DD"
    }
  }
}

### Parsing Guidelines:
1. **Match the exact field names** shown above for each tab.
2. **Return null for missing fields** rather than omitting them.
3. **Maintain proper capitalization** for names, institutions, and proper nouns.
4. **Sort entries in descending order** (most recent first) for Professional Experience, Education, Licenses, and Certifications.
5. **Format all dates** as:
   - Full dates: \`YYYY-MM-DD\`
   - Years only: \`YYYY\`
   - Date ranges: \`YYYY-YYYY\`
6. **Ensure consistent location formatting** as \`"City, State"\`.
7. **Capture all relevant license numbers, certification numbers, and expiration dates** where available.
8. **For healthcare professionals, prioritize:**
   - Board certifications (e.g., ABIM, ABFM).
   - State medical licenses with numbers and expiration dates.
   - DEA numbers, NPI, and payer credentials.
   - Residency and fellowship programs under Education.
9. **For Compliance, Screening, and Health categories,** include relevant training, background checks, drug screens, and health screenings.
10. **Ensure all sections are returned, even if empty** (use empty arrays \`[]\` or null values).

Parse this complete CV text into JSON format following the structure above:

${documentText}`
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 4000
      });

      if (!chatResponse.choices[0].message.content) {
        throw new Error('No content in GPT response');
      }

      const parsedCV = JSON.parse(chatResponse.choices[0].message.content);

      console.log('Raw GPT Response:', JSON.stringify(parsedCV, null, 2));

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