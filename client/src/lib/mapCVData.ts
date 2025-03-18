import { CVData } from "@/types/cv";

export function mapCVtoCredentials(cvData: CVData) {
  return {
    // Direct mapping from CV data to tabs
    personalInfo: cvData.personalInfo,
    workExperience: cvData.workExperience,
    education: cvData.education,
    certifications: cvData.certifications,
    publications: cvData.publications,
    presentations: cvData.presentations,
    researchExperience: cvData.researchExperience,
    honorsAndDistinctions: cvData.honorsAndDistinctions,
    skills: cvData.skills,
    otherSections: cvData.otherSections
  };
}