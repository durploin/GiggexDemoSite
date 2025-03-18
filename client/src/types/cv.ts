// Basic interfaces for common data structures
export interface WorkExperience {
  title: string;
  company: string;
  duration: string;
  responsibilities: string[];
  location?: string;
  department?: string;
}

export interface Education {
  degree: string;
  institution: string;
  year: string;
  location?: string;
  gpa?: string;
  specialization?: string;
}

export interface MedicalExperience extends WorkExperience {
  specialty?: string;
  clinicalSkills?: string[];
  procedures?: string[];
  patientPopulation?: string;
}

export interface TeachingExperience extends WorkExperience {
  coursesOrSubjects?: string[];
  studentLevel?: string;
  teachingMethods?: string[];
}

export interface ResearchExperience {
  title: string;
  institution: string;
  duration: string;
  supervisor: string;
  description: string;
  fundingSource?: string;
  researchArea?: string;
}

export interface Publication {
  title: string;
  authors: string[];
  journal?: string;
  year: string;
  doi?: string;
}

export interface Presentation {
  title: string;
  venue: string;
  date: string;
  type: string; // e.g., "Poster", "Oral", "Workshop"
}

export interface HonorAndDistinction {
  title: string;
  organization: string;
  year: string;
  description?: string;
}

export interface License {
  type: string;
  number: string;
  issuingAuthority: string;
  issueDate: string;
  expirationDate: string;
  status: string;
}

export interface Certification {
  name: string;
  issuingOrganization: string;
  issueDate: string;
  expirationDate?: string;
  certificationNumber?: string;
}

// Main CV data interface organized by tabs
export interface CVData {
  // Identification tab
  personalInfo?: {
    firstName: string;
    middleName?: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
    dateOfBirth?: string;
    nationality?: string;
  };

  // Professional Experience tab
  workExperience: WorkExperience[];
  medicalEmployment?: MedicalExperience[];
  teachingExperience?: TeachingExperience[];

  // Education tab
  education: Education[];
  continuingEducation?: Education[];

  // Certifications tab
  licenses?: License[];
  certifications?: Certification[];
  skills: string[];
  specialties?: string[];
  languages?: string[];
  professionalActivities?: string[];
  additionalQualifications?: string[];

  // Research tab
  researchExperience: ResearchExperience[];
  publications: Publication[];
  presentations: Presentation[];
  honorsAndDistinctions: HonorAndDistinction[];
  researchInterests?: string[];
  grantsFunding?: string[];

  // Immigration tab (optional, based on requirements)
  immigrationStatus?: {
    visaType?: string;
    visaExpiry?: string;
    workAuthorization?: string;
    countryOfOrigin?: string;
  };
}