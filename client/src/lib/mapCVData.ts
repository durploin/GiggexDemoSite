import { CVData } from "@/types/cv";

// Maps CV data to the appropriate credential tabs
export function mapCVtoCredentials(cvData: CVData) {
  return {
    // Professional Experience tab
    workExperience: cvData.workExperience || [],

    // Education tab
    education: cvData.education || [],

    // Certifications tab
    certifications: cvData.certifications || [],

    // Professional References tab (using research experience as references)
    researchExperience: cvData.researchExperience || [],

    // Research tab
    publications: cvData.publications || [],
    presentations: cvData.presentations || [],

    // Professional Experience tab (additional recognition)
    honorsAndDistinctions: cvData.honorsAndDistinctions || [],

    // Skills are mapped to Professional Experience section
    skills: cvData.skills || [],

    // Any other sections go to otherSections
    otherSections: cvData.otherSections || {}
  };
}