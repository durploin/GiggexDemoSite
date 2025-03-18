import { CVData } from "@/types/cv";

export interface MappedCVData {
  workExperience: Array<{
    title: string;
    company: string;
    duration: string;
    responsibilities: string[];
  }>;
  education: Array<{
    degree: string;
    institution: string;
    year: string;
  }>;
  skills: string[];
  certifications: string[];
  researchExperience: Array<{
    title: string;
    duration: string;
    description: string;
    supervisor: string;
    institution: string;
  }>;
  publications: string[];
  presentations: string[];
  honorsAndDistinctions: Array<{
    title: string;
    organization: string;
    year: string;
  }>;
}

export function mapCVtoCredentials(cvData: CVData): MappedCVData {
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
