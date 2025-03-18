import { useState } from 'react';

export interface WorkExperience {
  title: string;
  company: string;
  duration: string;
  responsibilities: string[];
}

export interface Education {
  degree: string;
  institution: string;
  year: string;
}

export interface HonorAndDistinction {
  title: string;
  organization: string;
  year: string;
}

export interface ResearchExperience {
  title: string;
  institution: string;
  duration: string;
  supervisor: string;
  description: string;
}

interface PersonalInfo {
  // Common fields across different IDs
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  zipCode: string;
  sex: string;

  // Driver's License specific
  licenseNumber: string;

  // Passport specific
  passportNumber: string;
  nationality: string;
  issuingCountry: string;

  // Military ID specific
  militaryIdNumber: string;
  rank: string;
  branch: string;
  bloodType: string;

  // State ID specific
  stateIdNumber: string;
  height: string;
  weight: string;
  eyeColor: string;
  hairColor: string;

  // CV Data
  workExperience?: WorkExperience[];
  education?: Education[];
  skills?: string[];
  certifications?: string[];
  researchExperience?: ResearchExperience[];
  publications?: string[];
  presentations?: string[];
  honorsAndDistinctions?: HonorAndDistinction[];
}

export function useCredentialForm() {
  const [personalInfo, setPersonalInfo] = useState<PersonalInfo>({
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    address1: '',
    address2: '',
    city: '',
    state: '',
    zipCode: '',
    sex: '',

    // Driver's License
    licenseNumber: '',

    // Passport
    passportNumber: '',
    nationality: '',
    issuingCountry: '',

    // Military ID
    militaryIdNumber: '',
    rank: '',
    branch: '',
    bloodType: '',

    // State ID
    stateIdNumber: '',
    height: '',
    weight: '',
    eyeColor: '',
    hairColor: '',

    // CV Data - Initialize to empty arrays or undefined
    workExperience: [],
    education: [],
    skills: [],
    certifications: [],
    researchExperience: [],
    publications: [],
    presentations: [],
    honorsAndDistinctions: []
  });

  const updateField = (field: keyof PersonalInfo, value: string) => {
    setPersonalInfo(prev => ({ ...prev, [field]: value }));
  };

  const setFormData = (data: Partial<PersonalInfo>) => {
    setPersonalInfo(prev => ({ ...prev, ...data }));
  };

  return {
    personalInfo,
    updateField,
    setFormData
  };
}