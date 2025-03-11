import { z } from "zod";

// Base interfaces for database entities
export interface ShiftTypeDetail {
  id: number;
  name: string;
  code: string;
}

export interface Specialty {
  id: number;
  name: string;
  code: string;
}

export interface Job {
  id: number;
  title: string;
  hospitalId: number;
  hospital?: Hospital;
  description: string;
  salary: number;
  duration: string;
  specialtyId: number; // Changed from specialty to specialtyId
  specialty?: Specialty; // Added reference to Specialty
  requirements: string;
  shiftTypeId: number;
  shiftType?: ShiftTypeDetail;
  status: JobStatus;
  postedAt: string;
  applications?: Application[];
}

// Keep other interfaces unchanged
export interface Hospital {
  id: number;
  name: string;
  cityId: number;
  coordinates: {
    lat: number;
    lng: number;
  };
  specialties: string[];
  description?: string;
  distance?: number;
  rating?: {
    average: number;
    total: number;
    lastReviewDate: string;
  };
  reviews?: Array<{
    id: number;
    rating: number;
    comment: string;
    createdAt: string;
    providerRole?: string;
    isVerified: boolean;
  }>;
}

export type ApplicationStatus = 'pending' | 'reviewing' | 'shortlisted' | 'interviewing' | 'reference_check' |
  'offer_pending' | 'offered' | 'accepted' | 'rejected' | 'withdrawn' | 'expired';

export type JobStatus = 'open' | 'closed' | 'filled' | 'expired' | 'draft';

export interface Application {
  id: number;
  userId: number;
  jobId: number;
  status: ApplicationStatus;
  notes?: string;
  appliedAt: string;
  updatedAt: string;
  user?: {
    id: number;
    fullName: string;
    email: string;
    specialties: string[];
    yearsOfExperience: number;
    certifications: string[];
  };
  job?: Job;
  hospital?: Hospital;
  application: {
    id: number;
    status: ApplicationStatus;
  };
  userApplication: {
    status: ApplicationStatus;
  };
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: string;
  professionId?: number;
  yearsOfExperience: number;
  certifications: string[];
  defaultLocationName?: string;
  defaultRadius?: number;
  specialties: Array<Specialty>;
  shiftTypes: Array<ShiftTypeDetail>;
}

export interface City {
  id: number;
  name: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}

export interface HospitalReview {
  id: number;
  hospitalId: number;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
  providerRole?: string;
  isVerified: boolean;
}