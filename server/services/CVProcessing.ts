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
  // Call Azure Document Intelligence REST API for layout extraction
  const analyzeUrl = `${endpoint}/documentintelligence/documentModels/prebuilt-layout:analyze?api-version=2024-11-30&stringIndexType=utf16CodeUnit`;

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

  // Log the structure of the result to debug
  console.log('Document Analysis Result Structure:', JSON.stringify({
    status: result.status,
    pages: result.analyzeResult?.pages?.length || 0,
    contentLength: result.analyzeResult?.content?.length || 0
  }, null, 2));

  // Extract content from all pages
  let extractedText = '';

  if (result.analyzeResult?.pages) {
    // First get the main content
    extractedText = result.analyzeResult.content || '';

    // Then append any additional content from pages that might not be in the main content
    for (const page of result.analyzeResult.pages) {
      if (page.lines) {
        const pageText = page.lines.map((line: any) => line.content).join('\n');
        if (!extractedText.includes(pageText)) {
          extractedText += '\n' + pageText;
        }
      }
    }
  }

  console.log('Extracted Text Length:', extractedText.length);
  console.log('First 500 characters:', extractedText.substring(0, 500));
  console.log('Last 500 characters:', extractedText.substring(extractedText.length - 500));

  try {
    // Use GPT-4o to structure the extracted text
    const chatResponse = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a professional CV parser. Your task is to analyze the provided CV text and extract all possible information, regardless of the section headings or layout. Include every detail in a structured JSON format. If a heading or section is unrecognized, include it under a generic category like "otherSections" and maintain the original heading as a key.

The response MUST follow this exact JSON format:
{
    "personalInfo": {
        "name": string,
        "email": string,
        "phone": string,
        "location": string,
        "linkedin": string,
        "website": string
    },
    "objective": string,
    "workExperience": [
        {
            "company": string,
            "position": string,
            "location": string,
            "startDate": string,
            "endDate": string,
            "responsibilities": string[]
        }
    ],
    "education": [
        {
            "degree": string,
            "institution": string,
            "location": string,
            "startDate": string,
            "endDate": string,
            "graduationYear": string
        }
    ],
    "certifications": [
        {
            "name": string,
            "institution": string,
            "date": string
        }
    ],
    "skills": string[],
    "languages": [
        {
            "language": string,
            "proficiency": string
        }
    ],
    "researchExperience": [
        {
            "title": string,
            "institution": string,
            "location": string,
            "startDate": string,
            "endDate": string,
            "description": string
        }
    ],
    "presentations": [
        {
            "title": string,
            "event": string,
            "date": string,
            "location": string,
            "description": string
        }
    ],
    "honorsAndDistinctions": [
        {
            "title": string,
            "organization": string,
            "date": string,
            "description": string
        }
    ],
    "projects": [
        {
            "title": string,
            "description": string,
            "technologies": string[],
            "role": string,
            "startDate": string,
            "endDate": string
        }
    ],
    "publications": [
        {
            "title": string,
            "journal": string,
            "date": string,
            "url": string
        }
    ],
    "volunteerExperience": [
        {
            "organization": string,
            "role": string,
            "location": string,
            "startDate": string,
            "endDate": string,
            "responsibilities": string[]
        }
    ],
    "interests": string[],
    "references": [
        {
            "name": string,
            "role": string,
            "contact": string
        }
    ],
    "awards": [
        {
            "title": string,
            "organization": string,
            "date": string
        }
    ],
    "otherSections": {
        "<Custom Heading>": [
            {
                "details": string
            }
        ]
    }
}`
        },
        {
          role: "user",
          content: `Parse the following CV text into the required JSON structure:\n\n${extractedText}`
        }
      ],
      response_format: { type: "json_object" }
    });

    const parsedCV = JSON.parse(chatResponse.choices[0].message.content);

    // Return only the fields defined in our CVData interface for now
    // We can expand the interface later if needed
    return {
      personalInfo: {
        name: parsedCV.personalInfo?.name || '',
        email: parsedCV.personalInfo?.email || '',
        phone: parsedCV.personalInfo?.phone || '',
        location: parsedCV.personalInfo?.location || ''
      },
      education: Array.isArray(parsedCV.education) ? parsedCV.education.map(edu => ({
        degree: edu.degree || '',
        institution: edu.institution || '',
        year: edu.graduationYear || edu.endDate || ''
      })) : [],
      workExperience: Array.isArray(parsedCV.workExperience) ? parsedCV.workExperience.map(exp => ({
        title: exp.position || '',
        company: exp.company || '',
        duration: `${exp.startDate || ''} - ${exp.endDate || ''}`,
        responsibilities: Array.isArray(exp.responsibilities) ? exp.responsibilities : []
      })) : [],
      skills: Array.isArray(parsedCV.skills) ? parsedCV.skills : [],
      certifications: Array.isArray(parsedCV.certifications) ? parsedCV.certifications.map(cert => cert.name) : []
    };
  } catch (error) {
    console.error('Error processing CV data:', error);
    throw new Error(`Failed to process CV data: ${error instanceof Error ? error.message : String(error)}`);
  }
}