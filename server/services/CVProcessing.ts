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

  // Extract the content from the document analysis result
  const extractedText = result.analyzeResult?.content || '';

  try {
    // Use GPT-4o to structure the extracted text
    const chatResponse = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a CV parsing expert. Extract structured information from the CV text into specific categories. The response MUST follow this exact JSON schema:
{
  "personalInfo": {
    "name": string,
    "email": string,
    "phone": string,
    "location": string
  },
  "education": [
    {
      "degree": string,
      "institution": string,
      "year": string
    }
  ],
  "workExperience": [
    {
      "title": string,
      "company": string,
      "duration": string,
      "responsibilities": string[]
    }
  ],
  "skills": string[],
  "certifications": string[]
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

    // Validate and ensure array fields exist with proper defaults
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
        year: edu.year || ''
      })) : [],
      workExperience: Array.isArray(parsedCV.workExperience) ? parsedCV.workExperience.map(exp => ({
        title: exp.title || '',
        company: exp.company || '',
        duration: exp.duration || '',
        responsibilities: Array.isArray(exp.responsibilities) ? exp.responsibilities : []
      })) : [],
      skills: Array.isArray(parsedCV.skills) ? parsedCV.skills : [],
      certifications: Array.isArray(parsedCV.certifications) ? parsedCV.certifications : []
    };
  } catch (error) {
    console.error('Error processing CV data:', error);
    throw new Error(`Failed to process CV data: ${error instanceof Error ? error.message : String(error)}`);
  }
}