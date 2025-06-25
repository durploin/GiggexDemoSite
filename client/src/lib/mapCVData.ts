import { CVData } from "@/types/cv";

// Maps ChatGPT extracted CV sections to credential categories
export function mapCVtoCredentials(cvData: Record<string, any>) {
  // Initialize mapped data structure matching credential categories
  const mappedData: Record<string, string> = {
    "Identification": "",
    "Professional Experience": "",
    "Education": "",
    "Licenses": "",
    "Certifications": "",
    "Professional References": "",
    "Health Records": "",
    "Screening and Health": "",
    "Insurance": "",
    "Payer Credentials": "",
    "Compliance": "",
    "Research": "",
    "Immigration": ""
  };

  // Process each section from the raw CV data
  Object.entries(cvData).forEach(([key, value]) => {
    // Skip if value is null or undefined
    if (!value) return;

    const valueStr = Array.isArray(value) ? value.join('\n') : String(value);

    // Map sections to corresponding credential categories
    switch (key) {
      case "personalInformation":
        mappedData["Identification"] += `Personal Information:\n${valueStr}\n\n`;
        break;
      case "workExperience":
      case "medicalEmployment":
      case "teachingExperience":
        mappedData["Professional Experience"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "education":
      case "continuingEducation":
        mappedData["Education"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "licenses":
      case "stateRegistrations":
        mappedData["Licenses"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "certifications":
      case "specialties":
      case "skills":
        mappedData["Certifications"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "references":
      case "professionalReferences":
        mappedData["Professional References"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "healthRecords":
      case "immunizations":
        mappedData["Health Records"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "screeningResults":
      case "physicalExams":
        mappedData["Screening and Health"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "insuranceInfo":
      case "malpracticeInsurance":
        mappedData["Insurance"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "npiNumber":
      case "medicareEnrollment":
      case "medicaidEnrollment":
        mappedData["Payer Credentials"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "complianceTraining":
      case "hipaaTraining":
      case "oshaTraining":
        mappedData["Compliance"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "researchExperience":
      case "publications":
      case "presentations":
      case "clinicalTrials":
        mappedData["Research"] += `${key}:\n${valueStr}\n\n`;
        break;
      case "visaStatus":
      case "workAuthorization":
      case "immigrationDocuments":
        mappedData["Immigration"] += `${key}:\n${valueStr}\n\n`;
        break;
    }
  });

  // Clean up empty sections
  Object.keys(mappedData).forEach(key => {
    if (!mappedData[key]) {
      mappedData[key] = `No data available for ${key}`;
    }
  });

  return mappedData;
}

// Function to map CV data to credential sections from raw extracted text
export function mapCVData(extractedText: string): Record<string, string[]> {
  const sections: Record<string, string[]> = {
    "Identification": [],
    "Education": [],
    "Licenses": [],
    "Certifications": [],
    "Professional Experience": [],
    "Screening and Health": [],
    "Medical Employment": [],
    "Payer Credentials": [],
    "Skills & Interests": [],
    "Professional Activities": [],
    "Additional Qualifications": [],
    "Immigration": []
  };

  if (!extractedText) {
    return sections;
  }

  // Split by section headers
  const sectionRegex = /^([A-Za-z &]+):\s*$/gm;
  const parts = extractedText.split(sectionRegex);
  
  for (let i = 1; i < parts.length; i += 2) {
    const sectionName = parts[i].trim();
    const content = parts[i + 1]?.trim();
    
    if (content && sections[sectionName]) {
      sections[sectionName].push(content);
    }
  }

  return sections;
}