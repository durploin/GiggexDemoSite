import { AzureKeyCredential, DocumentAnalysisClient } from "@azure/ai-form-recognizer";
import { Configuration, OpenAIApi } from "openai";

if (!process.env.AZURE_FORM_RECOGNIZER_ENDPOINT || !process.env.AZURE_FORM_RECOGNIZER_KEY) {
  throw new Error("Azure Form Recognizer credentials are not configured");
}

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OpenAI API key is not configured");
}

const client = new DocumentAnalysisClient(
  process.env.AZURE_FORM_RECOGNIZER_ENDPOINT,
  new AzureKeyCredential(process.env.AZURE_FORM_RECOGNIZER_KEY)
);

const openai = new OpenAIApi(new Configuration({
  apiKey: process.env.OPENAI_API_KEY
}));

export async function analyzeResume(buffer: Buffer): Promise<ResumeAnalysisResult> {
  try {
    console.log('Starting resume analysis');

    // 1. Azure Document Analysis
    const poller = await client.beginAnalyzeDocument(
      "prebuilt-document",
      buffer,
      {
        pages: "1-",
        features: {
          entities: true,
          keyPhrases: true,
          languages: true,
          extractHandwrittenText: true
        }
      }
    );

    const result = await poller.pollUntilDone();
    console.log('Document analysis completed');

    // 2. Extract text and metadata
    const metadata = {
      documentType: result.documentType,
      confidence: result.confidence,
      entities: result.entities.map(e => ({
        category: e.category,
        text: e.text,
        confidence: e.confidence
      })),
      languages: result.languages.map(l => ({
        name: l.name,
        confidence: l.confidence
      }))
    };

    // 3. ChatGPT Analysis
    const chatGptPrompt = `
    Please analyze the following resume/CV text and extract key information in JSON format:

    ${result.content}

    Please format the response as JSON with the following structure:
    {
      "personalInfo": {
        "name": "",
        "email": "",
        "phone": "",
        "location": ""
      },
      "education": [
        {
          "degree": "",
          "institution": "",
          "year": ""
        }
      ],
      "workExperience": [
        {
          "title": "",
          "company": "",
          "duration": "",
          "responsibilities": []
        }
      ],
      "skills": [],
      "certifications": []
    }
    `;

    const chatResponse = await openai.createChatCompletion({
      model: "gpt-4",
      messages: [
        {
          role: "system",
          content: "You are a resume parsing assistant. Extract and structure information from resumes and CVs."
        },
        {
          role: "user",
          content: chatGptPrompt
        }
      ]
    });

    const parsedInfo = JSON.parse(chatResponse.data.choices[0].message?.content || "{}");

    // 4. Combine results
    return {
      metadata,
      extractedText: result.content,
      parsedInformation: parsedInfo,
      confidence: result.confidence,
      status: 'analyzed'
    };

  } catch (error) {
    console.error('Error analyzing resume:', error);
    throw new Error(`Failed to analyze resume: ${error instanceof Error ? error.message : String(error)}`);
  }
}

interface ResumeAnalysisResult {
  metadata: {
    documentType: string;
    confidence: number;
    entities: Array<{
      category: string;
      text: string;
      confidence: number;
    }>;
    languages: Array<{
      name: string;
      confidence: number;
    }>;
  };
  extractedText: string;
  parsedInformation: {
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
  };
  confidence: number;
  status: 'pending' | 'analyzing' | 'analyzed' | 'failed';
}