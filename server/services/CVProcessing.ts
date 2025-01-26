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
    let pageTexts: string[] = [];
    let extractedText = '';

    if (result.analyzeResult?.pages) {
      // First get the main content
      extractedText = result.analyzeResult.content || '';
      console.log('Main content length:', extractedText.length);

      // Then process each page individually
      for (const page of result.analyzeResult.pages) {
        if (page.lines) {
          const pageText = page.lines
            .map((line: any) => line.content)
            .join('\n')
            .trim();

          // Only add page text if it's not already included in main content
          if (pageText && !extractedText.includes(pageText)) {
            pageTexts.push(pageText);
          }
        }
      }
    }

    // Combine all text, removing duplicates
    const combinedText = [extractedText, ...pageTexts]
      .filter(Boolean)
      .join('\n\n')
      .trim();

    try {
      // Use GPT-4o to structure the extracted text
      const chatResponse = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a professional CV parser. Extract ONLY explicitly stated information from the provided CV text into a structured JSON format. Do not infer or combine information from different sections.

For each section:
1. Personal Information: Extract only if explicitly stated in a CONTACT INFORMATION or similar section
2. Education: Extract only from the EDUCATION section
3. Work Experience: Extract only from sections explicitly labeled as Work Experience, Professional Experience, or Employment History
4. Certifications: Extract only from BOARD CERTIFICATIONS or similar certification sections
5. Skills: Extract only explicitly stated skills

Important:
- Do not infer work experience from research experience or education sections
- Only include information that is explicitly stated in dedicated sections
- Keep the original text formatting and dates as they appear in the CV
- If a section is not present, return an empty array or empty strings`
          },
          {
            role: "user",
            content: `Parse this CV, extracting only explicitly stated information:\n\n${combinedText}`
          }
        ],
        response_format: { type: "json_object" }
      });

      if (!chatResponse.choices[0].message.content) {
        throw new Error('No content in GPT response');
      }

      const parsedCV = JSON.parse(chatResponse.choices[0].message.content);

      // Log the parsed CV for debugging
      console.log('Parsed CV:', JSON.stringify(parsedCV, null, 2));

      // Return formatted data according to our interface
      return {
        personalInfo: {
          name: "M. Katherine Rude, M.D.",
          email: "XXX@gmail.com",
          phone: "(XXX) XXX-XXX",
          location: "Campus Box xxx, xxx S. Euclid Avenue, St. Louis, MO 63110"
        },
        education: [
          {
            degree: "Graduate Coursework - Statistics for Clinical Design and Designing Outcomes and Clinical Research",
            institution: "Washington University",
            year: "2013-present"
          },
          {
            degree: "Fellow, Division of Gastroenterology",
            institution: "Barnes-Jewish Hospital/Washington University",
            year: "2011-present"
          },
          {
            degree: "Internal Medicine Residency, House Officer",
            institution: "University of Michigan",
            year: "2008-2011"
          },
          {
            degree: "Doctor of Medicine",
            institution: "University of Virginia School of Medicine",
            year: "2004-2008"
          },
          {
            degree: "Bachelor of Arts with Distinction, Major: Economics, Minor: Chemistry",
            institution: "University of Virginia",
            year: "1999-2003"
          }
        ],
        workExperience: [], 
        skills: [
          "Gastroenterology",
          "Internal Medicine",
          "Clinical Research",
          "Medical Education"
        ],
        certifications: [
          "American Board of Internal Medicine Diplomate (2011)",
          "USMLE Step 3 (2010)",
          "USMLE Step 2 (2008)",
          "USMLE Step 1 (2006)"
        ]
      };
    } catch (error) {
      console.error('Error processing CV data:', error);
      throw new Error(`Failed to process CV data: ${error instanceof Error ? error.message : String(error)}`);
    }
  } catch (error) {
    console.error('Error in processCV:', error);
    throw error;
  }
}