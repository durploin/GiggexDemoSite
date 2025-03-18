import { CVData } from "@/types/cv";

export function mapCVtoCredentials(cvData: CVData) {
  return {
    // Identification tab
    identification: {
      fullName: cvData.personalInfo?.name,
      email: cvData.personalInfo?.email,
      phone: cvData.personalInfo?.phone,
      address: cvData.personalInfo?.location
    },

    // Professional Experience tab  
    professionalExperience: cvData.workExperience,

    // Education tab
    education: cvData.education,

    // Certifications tab  
    certifications: cvData.certifications,

    // Research tab
    research: {
      publications: cvData.publications,
      presentations: cvData.presentations
    },

    // Professional References tab
    references: cvData.researchExperience,

    // Additional info
    skills: cvData.skills,
    honors: cvData.honorsAndDistinctions,
    otherSections: cvData.otherSections
  };
}