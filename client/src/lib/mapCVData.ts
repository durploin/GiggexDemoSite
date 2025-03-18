import { CVData } from "@/types/cv";

// Maps CV data to the appropriate credential tabs
export function mapCVtoCredentials(cvData: CVData) {
  // Helper function to filter certifications by type
  const filterCertifications = (type: 'license' | 'certification') => {
    const licenseKeywords = ['license', 'licensure', 'board certified', 'board certification'];
    return (cvData.certifications || []).filter(cert => 
      type === 'license' 
        ? licenseKeywords.some(keyword => cert.toLowerCase().includes(keyword))
        : !licenseKeywords.some(keyword => cert.toLowerCase().includes(keyword))
    );
  };

  return {
    // Identification tab
    personalInfo: cvData.personalInfo || {
      name: '',
      email: '',
      phone: '',
      location: ''
    },

    // Professional Experience tab
    workExperience: cvData.workExperience || [],
    skills: cvData.skills || [],
    honorsAndDistinctions: cvData.honorsAndDistinctions || [],

    // Education tab
    education: cvData.education || [],

    // Licenses tab (certifications that are licenses)
    licenses: filterCertifications('license'),

    // Certifications tab (non-license certifications)
    certifications: filterCertifications('certification'),

    // Research tab
    publications: cvData.publications || [],
    presentations: cvData.presentations || [],

    // Professional References tab
    references: cvData.researchExperience?.map(exp => ({
      name: exp.supervisor,
      title: exp.title,
      institution: exp.institution,
      duration: exp.duration,
      details: exp.description
    })) || [],

    // Any custom sections that don't fit elsewhere
    otherSections: cvData.otherSections || {}
  };
}