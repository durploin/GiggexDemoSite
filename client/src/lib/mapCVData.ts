import { CVData } from "@/types/cv";

// Comprehensive mapping function to convert CV data to the form fields
export function mapCVtoCredentials(cvData: CVData) {
  return {
    // Professional Experience tab
    workExperience: [
      ...(cvData.workExperience || []),
      ...(cvData.medicalEmployment || []),
      ...(cvData.teachingExperience || [])
    ],

    // Education tab
    education: [
      ...(cvData.education || []),
      ...(cvData.continuingEducation || [])
    ],

    // Certifications tab
    licenses: cvData.licenses || [],
    certifications: cvData.certifications || [],
    skills: cvData.skills || [],
    specialties: cvData.specialties || [],
    languages: cvData.languages || [],
    professionalActivities: cvData.professionalActivities || [],

    // Research tab
    researchExperience: cvData.researchExperience || [],
    publications: cvData.publications || [],
    presentations: cvData.presentations || [],
    honorsAndDistinctions: cvData.honorsAndDistinctions || [],
    researchInterests: cvData.researchInterests || [],
    grantsFunding: cvData.grantsFunding || [],

    // Immigration tab
    immigrationStatus: cvData.immigrationStatus || {
      visaType: null,
      visaExpiry: null,
      workAuthorization: null,
      countryOfOrigin: null
    },

    // Add additional qualifications from all relevant sections
    additionalQualifications: [
      ...(cvData.additionalQualifications || []),
      ...(cvData.professionalActivities || [])
    ]
  };
}