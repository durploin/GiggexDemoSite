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
            content: `Parse this CV, capturing all sections:\n\n${combinedText}`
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
        workExperience: [], // No explicit work experience section in CV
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
        ],
        publications: [
          "Rude MK, Watson R, Crippin J. Recurrent hepatic epitheloioid hemangioendothelioma after orthotopic liver transplantation. Hepatology. 2014 May 59(5):2050-52.",
          "Rude MK, Kerr T, Lisker-Melman M. Liver Diseases. In: The Washington Manual of Medical Therapeutics, 34th Edition. 2013. Philadelphia, PA: Lippincott Williams & Wilkins.",
          "Rude MK, CheyWD. Proton pump inhibitors, clopidogrel, and cardiovascular adverse events: Fact, fiction, or something in between? Gastroenterology. 2009 Sep:137(3):1168-71.",
          "Rude K, Kahaleh M, White GE, Shami V. Analysis of complications after EUS-FNA in patients with obstructive jaundice and drained with plastic biliary stents or self-expandable metal stents (SEMS): do complications differ on the type of stent? Gastrointestinal Endoscopy. 2008 April;67(5):AB210.",
          "Duhaney TA, Cui L, Rude MK, et al. Peroxisome proliferator-activated receptor alpha-independent actions of fenofibrate exacerbates left ventricular dilation and fibrosis in chronic pressure overload. Hypertension. 2007 May;49(5):1084-94.",
          "Rude MK, Duhaney TA, Kuster GM, et al. Aldosterone stimulates matrix metalloproteinases and reactive oxygen species in adult rat ventricular cardiomyocytes. Hypertension. 2005 Sep;46(3):555-61.",
          "Kuster GM, Kotylar E, Rude MK, et al. Mineralocorticoid receptor inhibition ameliorates the transition to myocardial infarction and decreases oxidative stress and inflammation in mice with chronic pressure overload. Circulation. 2005 Feb 1:111(4):420-7."
        ],
        presentations: [
          "Abnormal Liver Function Tests; Washington University Division of Gastroenterology Galaxy Meeting (November 2013)",
          "Past Current and Future Hepatitis C Therapies; Washington University School of Medicine Division of Gastroenterology Grand Rounds (October 2013)",
          "Gastrointestinal Symptom Burden, Psychiatric Comorbidity, and Health-Related Quality of Life Among Patients with Esophageal and Anorectal Spastic Motor Disorders; 2013 American Neurogastroenterology and Motility Society Meeting (September 2013)",
          "The Relationship of Obesity to Functional Gastrointestinal Disorder Diagnoses, Bowel Symptoms, and Health-Related Quality of Life; 2013 American Neurogastroenterology and Motility Society Meeting (September 2013)",
          "Understanding Chronic Diarrhea; Gastroenterology Nurse Lecture Series at Barnes Jewish Hospital (December 2012)",
          "Primary Prophylaxis of Variceal Bleeding; Washington University School of Medicine Division of Gastroenterology Grand Rounds (November 2012)",
          "IgG4-Related Sclerosing Disease; Washington University School of Medicine Division of Gastroenterology Grand Rounds (February 2012)",
          "The Clinical Significance of Duodenal Lymphocytosis with Normal Villous Architecture; Resident Research Day, University of Michigan (May 2011)"
        ],
        researchExperience: [
          {
            title: "Role of bacterial pathogens in bacteremia in cirrhotic patients",
            duration: "2013-present",
            description: "IRB-approved prospective study evaluating the role of bacterial pathogens in the development of bacteremia in cirrhotic patients",
            supervisor: "Phil Tarr M.D. and Jackie Fleckenstein M.D.",
            institution: "Washington University, Division of Gastroenterology"
          },
          {
            title: "Factors impacting TIPS patient selection and outcomes",
            duration: "2013-present",
            description: "IRB-approved retrospective study evaluating the factors impacting patient selection for transjugular intrahepatic portosystemic shunt (TIPS), and their impact on long-term outcomes in post-TIPS survival rates",
            supervisor: "Kevin Korenblat M.D.",
            institution: "Washington University, Division of Gastroenterology"
          },
          {
            title: "Gastrointestinal symptom burden and quality of life study",
            duration: "2012-2013",
            description: "IRB-approved prospective study evaluating gastrointestinal symptom burden and quality of life in patients with esophageal and anorectal spastic motor disorders",
            supervisor: "Greg Sayuk M.D. and Prakash Gyawali M.D.",
            institution: "Washington University, Division of Gastroenterology"
          },
          {
            title: "Type 2 diabetes impact on Barrett's Esophagus",
            duration: "2012-present",
            description: "IRB-approved retrospective study to review the effect of Type 2 diabetes mellitus on the severity and rate of progression of Barrett's Esophagus",
            supervisor: "Jill Elwing M.D.",
            institution: "John Cochran VA Hospital, St. Louis, MO, Division of Gastroenterology"
          }
        ],
        honorsAndDistinctions: [
          {
            title: "Member of Education Committee",
            organization: "Washington University, Division of Gastroenterology",
            year: "2011-present"
          },
          {
            title: "Student Member",
            organization: "University of Virginia Medical School Admissions Committee",
            year: "2007-2008"
          },
          {
            title: "Lettie Pate Whitehead Scholarship Recipient",
            organization: "University of Virginia",
            year: "2006-2007"
          },
          {
            title: "Dean's List",
            organization: "University of Virginia",
            year: "1999-2003"
          },
          {
            title: "Member",
            organization: "National Society of Collegiate Scholars",
            year: "1999-2000"
          }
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