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

export async function processCV(documentBuffer: Buffer): Promise<string | null> {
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
            content: `Your task is to extract content from any CV text and assign each section of information to one of the following predefined tabs:

Available Tabs:
- Identification
- Education
- Licenses
- Certifications
- Professional Experience
- Screening and Health
- Medical Employment
- Insurance
- Teaching
- Payer Credentials
- Skills & Interests
- Compliance
- Professional Activities
- Research
- Additional Qualifications
- Immigration

General Rules:
- Map CV content to the most appropriate tab based on heading or content, even if the section has no heading. Use AI inference where needed.
- Only use the tabs listed above. If content doesn't clearly fit a tab, choose the closest match using content context.
- Keep original text for each section. Do not modify, summarize, or rephrase it.

Examples of Common Mappings:
- Identification: Name, email, phone, address, LinkedIn
- Education: Degrees, universities, graduation years
- Licenses: Medical licenses, license numbers, issue dates
- Certifications: Board certifications, CPR/ACLS, certificate names with dates
- Professional Experience: Work history, job roles, employment dates
- Screening and Health: Vaccinations, TB tests, drug screening, physicals
- Medical Employment: Specific healthcare-related jobs, hospital employment
- Insurance: Malpractice coverage, liability insurance
- Teaching: Lectures, teaching roles, academic positions
- Payer Credentials: Medicare/Medicaid numbers, payer enrollments
- Skills & Interests: Languages, technical skills, hobbies
- Compliance: Legal clearances, background checks, policy compliance
- Professional Activities: Memberships, committee roles, conferences
- Research: Research projects, publications, lab work
- Additional Qualifications: Awards, honors, unique skills not covered elsewhere
- Immigration: Visa status, citizenship, work authorization

Fallback Rule:
If uncertain, choose the closest tab. For instance, "Awards" could go under Additional Qualifications or Professional Activities, depending on context.

Output Format:
List the extracted sections under each tab name. If a tab has no matching data, it should be left blank.`
          },
          {
            role: "user",
            content: `Parse this complete CV:\n\n${documentText}`
          }
        ],
        max_tokens: 4000
      });

      if (!chatResponse.choices[0].message.content) {
        throw new Error('No content in GPT response');
      }

      // Parse the GPT response
      const parsedCV = chatResponse.choices[0].message.content;

      // Debug log the raw parsed data
      console.log('Raw GPT Response:', parsedCV);

      return parsedCV;

    } catch (error) {
      console.error('Error processing CV data:', error);
      throw new Error(`Failed to process CV data: ${error instanceof Error ? error.message : String(error)}`);
    }
  } catch (error) {
    console.error('Error in processCV:', error);
    throw error;
  }
}