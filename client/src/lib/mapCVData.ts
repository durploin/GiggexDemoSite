import { CVData } from "@/types/cv";

// Simple mapping function to convert CV data to the form fields
export function mapCVtoCredentials(cvData: CVData) {
  return {
    workExperience: cvData.workExperience || [],
    education: cvData.education || [],
    skills: cvData.skills || [],
    certifications: cvData.certifications || [],
    researchExperience: cvData.researchExperience || [],
    publications: cvData.publications || [],
    presentations: cvData.presentations || [],
    honorsAndDistinctions: cvData.honorsAndDistinctions || []
  };
}