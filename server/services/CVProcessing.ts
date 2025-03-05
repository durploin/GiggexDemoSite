import { DocumentField } from "@azure/ai-form-recognizer";
import OpenAI from "openai";

export interface CVData {
  Identification: {
    firstName: string;
    lastName: string;
    address1: string;
    city: string;
    state: string;
    zipCode: string;
    email: string;
    phone: string;
  };
  Education: Array<{
    degree: string;
    institution: string;
    location: string;
    year: string;
    specialization?: string;
    type?: string;
  }>;
  Licenses: Array<{
    name: string;
    issuingBody: string;
    number: string;
    issuedDate: string;
    expiryDate: string;
    status: 'Active' | 'Expired';
  }>;
  Certifications: Array<{
    name: string;
    issuingBody: string;
    number: string;
    issuedDate: string;
    expiryDate: string;
    status: 'Active' | 'Expired';
  }>;
  "Professional Experience": Array<{
    title: string;
    organization: string;
    location: string;
    department?: string;
    duration: string;
    responsibilities: string[];
    achievements?: string[];
  }>;
  "Screening and Health": {
    backgroundCheckStatus: string;
    drugScreenStatus: string;
    healthCheckStatus: string;
  };
  Insurance: {
    malpracticeInsurance: {
      provider: string;
      policyNumber: string;
      coverageAmount: string;
      validFrom: string;
      validTo: string;
    };
  };
  "Payer Credentials": {
    NPI: string;
    MedicareID: string;
    MedicaidID: string;
    DEA: string;
  };
  Compliance: {
    HIPAATraining: {
      completed: boolean;
      date: string;
    };
    OSHACompliance: {
      completed: boolean;
      date: string;
    };
    StateCompliance: {
      type: string;
      status: string;
      lastUpdated: string;
    };
  };
  Research: Array<{
    title: string;
    journal: string;
    publicationDate: string;
    authors: string[];
    link?: string;
  }>;
  Immigration: {
    visaStatus: string;
    workAuthorization?: {
      type: string;
      number: string;
      validFrom: string;
      validTo: string;
    };
  };
}

if (!process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT || !process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY) {
  throw new Error("Azure Document Intelligence credentials are not configured");
}

const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT.replace(/\/$/, '');
const apiKey = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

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
      throw new Error(`Document Intelligence API error: ${response.status} ${response.statusText}`);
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
      documentText = result.analyzeResult.content || '';

      if (result.analyzeResult.pages) {
        for (const page of result.analyzeResult.pages) {
          if (page.lines) {
            const pageContent = page.lines
              .map(line => line.content)
              .join('\n');
            documentText += '\n' + pageContent;
          }
        }
      }

      console.log('Document text extracted successfully');
    }

    try {
      console.log('Sending to ChatGPT for analysis...');
      const completion = await openai.chat.completions.create({
        model: "gpt-4",
        messages: [
          {
            role: "system",
            content: "You are a CV parser that extracts information into JSON format. Parse the given CV text into a structured JSON object following the specified format. Ensure all required fields are present, using null for missing values."
          },
          {
            role: "user",
            content: `Analyze this CV and return a JSON object with the following exact structure:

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
  "Education": [{
    "degree": "String",
    "institution": "String",
    "location": "City, State",
    "year": "YYYY",
    "specialization": "String",
    "type": "String"
  }],
  "Licenses": [{
    "name": "String",
    "issuingBody": "String",
    "number": "String",
    "issuedDate": "YYYY-MM-DD",
    "expiryDate": "YYYY-MM-DD",
    "status": "Active | Expired"
  }],
  "Certifications": [{
    "name": "String",
    "issuingBody": "String",
    "number": "String",
    "issuedDate": "YYYY-MM-DD",
    "expiryDate": "YYYY-MM-DD",
    "status": "Active | Expired"
  }],
  "Professional Experience": [{
    "title": "String",
    "organization": "String",
    "location": "City, State",
    "department": "String",
    "duration": "YYYY-YYYY",
    "responsibilities": ["String"],
    "achievements": ["String"]
  }],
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
  "Research": [{
    "title": "String",
    "journal": "String",
    "publicationDate": "YYYY-MM-DD",
    "authors": ["String"],
    "link": "URL"
  }],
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

CV Text to analyze:
${documentText}`
          }
        ],
        response_format: { type: "json_object" }
      });

      if (!completion.choices[0].message.content) {
        throw new Error('No content in GPT response');
      }

      const parsedCV = JSON.parse(completion.choices[0].message.content);
      console.log('Successfully parsed CV data');
      return parsedCV;

    } catch (error) {
      console.error('Error processing CV with ChatGPT:', error);
      throw new Error(`Failed to process CV data with ChatGPT: ${error instanceof Error ? error.message : String(error)}`);
    }
  } catch (error) {
    console.error('Error in processCV:', error);
    throw error;
  }
}