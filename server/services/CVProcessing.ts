import { DocumentField } from "@azure-rest/ai-document-intelligence";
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
      // Get total number of pages for verification
      const totalPages = result.analyzeResult.pages?.length || 0;
      console.log('Document Analysis Stats:');
      console.log('Total pages found:', totalPages);

      // Get main content and content from each page
      documentText = result.analyzeResult.content || '';

      // Process each page's content sequentially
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
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a professional CV parser. Extract and structure the provided CV text into JSON format for a medical professional CV, organizing content into specific tabs. Use the following exact structure:

{
  "personalInfo": {
    "firstName": "string",
    "middleName": "string or null",
    "lastName": "string",
    "email": "string",
    "phone": "string",
    "address": "string",
    "dateOfBirth": "string or null",
    "nationality": "string or null"
  },
  "workExperience": [{
    "title": "string",
    "company": "string",
    "duration": "string",
    "responsibilities": ["string"],
    "location": "string or null",
    "department": "string or null"
  }],
  "medicalEmployment": [{
    "title": "string",
    "company": "string",
    "duration": "string",
    "responsibilities": ["string"],
    "specialty": "string or null",
    "clinicalSkills": ["string"],
    "procedures": ["string"],
    "patientPopulation": "string or null"
  }],
  "teachingExperience": [{
    "title": "string",
    "company": "string",
    "duration": "string",
    "responsibilities": ["string"],
    "coursesOrSubjects": ["string"],
    "studentLevel": "string",
    "teachingMethods": ["string"]
  }],
  "education": [{
    "degree": "string",
    "institution": "string",
    "year": "string",
    "location": "string or null",
    "gpa": "string or null",
    "specialization": "string or null"
  }],
  "continuingEducation": [{
    "degree": "string",
    "institution": "string",
    "year": "string",
    "location": "string or null"
  }],
  "licenses": [{
    "type": "string",
    "number": "string",
    "issuingAuthority": "string",
    "issueDate": "string",
    "expirationDate": "string",
    "status": "string"
  }],
  "certifications": [{
    "name": "string",
    "issuingOrganization": "string",
    "issueDate": "string",
    "expirationDate": "string or null",
    "certificationNumber": "string or null"
  }],
  "skills": ["string"],
  "specialties": ["string"],
  "languages": ["string"],
  "professionalActivities": ["string"],
  "researchExperience": [{
    "title": "string",
    "institution": "string",
    "duration": "string",
    "supervisor": "string",
    "description": "string",
    "fundingSource": "string or null",
    "researchArea": "string or null"
  }],
  "publications": [{
    "title": "string",
    "authors": ["string"],
    "journal": "string or null",
    "year": "string",
    "doi": "string or null"
  }],
  "presentations": [{
    "title": "string",
    "venue": "string",
    "date": "string",
    "type": "string"
  }],
  "honorsAndDistinctions": [{
    "title": "string",
    "organization": "string",
    "year": "string",
    "description": "string or null"
  }],
  "researchInterests": ["string"],
  "grantsFunding": ["string"],
  "immigrationStatus": {
    "visaType": "string or null",
    "visaExpiry": "string or null",
    "workAuthorization": "string or null",
    "countryOfOrigin": "string or null"
  }
}

Instructions:
1. Identify sections based on both headings and content context
2. Map medical-specific sections appropriately (e.g., clinical experience to medicalEmployment)
3. Maintain chronological order within each section
4. Include all dates and durations in consistent format
5. Split compound fields into arrays where appropriate
6. If a section is empty or not found, include it with empty arrays or null values
7. Do not summarize or modify the original text content
8. For specialties, extract both explicit mentions and implied specialties from experience
9. Include visa/immigration information only if explicitly stated`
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