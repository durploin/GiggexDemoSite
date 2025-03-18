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

export interface ResearchExperience {
  title: string;
  institution: string;
  duration: string;
  supervisor: string;
  description: string;
}

export interface HonorAndDistinction {
  title: string;
  organization: string;
  year: string;
}

export interface CVData {
  workExperience: WorkExperience[];
  education: Education[];
  skills: string[];
  certifications: string[];
  researchExperience: ResearchExperience[];
  publications: string[];
  presentations: string[];
  honorsAndDistinctions: HonorAndDistinction[];
}
