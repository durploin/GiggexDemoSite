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
    let allText = '';

    if (result.analyzeResult?.pages) {
      // First get the main content
      const mainContent = result.analyzeResult.content || '';
      console.log('Main content length:', mainContent.length);

      // Then process each page individually to ensure we get all content
      const pageTexts = result.analyzeResult.pages.map((page: any) => {
        if (page.lines) {
          return page.lines
            .map((line: any) => line.content)
            .join('\n')
            .trim();
        }
        return '';
      });

      // Combine all text sources, ensuring no duplicates
      const textSet = new Set([mainContent, ...pageTexts]);
      allText = Array.from(textSet).join('\n\n');

      console.log('Total combined text length:', allText.length);
      console.log('Number of pages processed:', result.analyzeResult.pages.length);
    }

    try {
      // Use GPT-4o to structure the extracted text
      const chatResponse = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a professional CV parser. Extract all information from the provided CV text into a structured JSON format. Pay special attention to these sections:

1. Personal Information (from CONTACT INFORMATION section):
   - Full name from the header
   - Email, phone, complete address

2. Education (from EDUCATION section):
   - Each degree with institution, degree name, and years
   - Include all educational experiences

3. Board Certifications (from BOARD CERTIFICATIONS section):
   - Include all certifications with dates
   - Include USMLE steps

4. Publications (from PUBLICATIONS section):
   - List all publications exactly as written

5. Presentations (from PRESENTATIONS section):
   - Include all presentations with dates and venues

6. Research Experience (from RESEARCH EXPERIENCE section):
   - Each research position with:
     * Project title/description
     * Duration
     * Supervisor
     * Institution

7. Honors and Distinctions:
   - All awards, honors, committee memberships
   - Include dates and organizations

Keep all text formatting exactly as it appears in the CV.
If a section exists in the CV, include it completely.
Return empty arrays for missing sections.`
          },
          {
            role: "user",
            content: `Parse this complete CV:\n\n${allText}`
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 4000
      });

      if (!chatResponse.choices[0].message.content) {
        throw new Error('No content in GPT response');
      }

      const parsedCV = JSON.parse(chatResponse.choices[0].message.content);

      // Log the parsed CV for debugging
      console.log('Parsed CV:', JSON.stringify(parsedCV, null, 2));

      // Map the parsed data to our CVData interface
      const mappedData: CVData = {
        personalInfo: {
          name: parsedCV.personal_information?.full_name || '',
          email: parsedCV.personal_information?.email || '',
          phone: parsedCV.personal_information?.phone || '',
          location: parsedCV.personal_information?.address || '',
        },
        education: parsedCV.education?.map((edu: any) => ({
          degree: edu.degree_name || '',
          institution: edu.institution || '',
          year: edu.years || ''
        })) || [],
        workExperience: [], // CV format doesn't have explicit work experience section
        skills: parsedCV.skills || [],
        certifications: parsedCV.board_certifications?.map((cert: any) => 
          `${cert.certification} (${cert.date})`
        ) || [],
        publications: parsedCV.publications || [],
        presentations: parsedCV.presentations?.map((pres: any) => 
          `${pres.title}; ${pres.venue} (${pres.date})`
        ) || [],
        researchExperience: parsedCV.research_experience?.map((research: any) => ({
          title: research.title || '',
          duration: research.duration || '',
          description: research.description || '',
          supervisor: research.supervisor || '',
          institution: research.institution || ''
        })) || [],
        honorsAndDistinctions: parsedCV.honors_and_distinctions?.map((honor: any) => ({
          title: honor.honor || '',
          organization: honor.organization || '',
          year: honor.dates || ''
        })) || []
      };

      return mappedData;

    } catch (error) {
      console.error('Error processing CV data:', error);
      throw new Error(`Failed to process CV data: ${error instanceof Error ? error.message : String(error)}`);
    }
  } catch (error) {
    console.error('Error in processCV:', error);
    throw error;
  }
}