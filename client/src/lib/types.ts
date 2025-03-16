import { z } from "zod";

export interface City {
  id: number;
  name: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}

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

// Update ShiftType to match database values
export type ShiftType = 'day' | 'night' | 'swing' | 'rotating' | 'on_call';

export interface ShiftTypeDetail {
  id: number;
  name: string;
  code: string;
  description?: string;
  isActive: boolean;
  displayOrder: number;
}

export type ApplicationStatus = 'pending' | 'reviewing' | 'shortlisted' | 'interviewing' | 'reference_check' |
  'offer_pending' | 'offered' | 'accepted' | 'rejected' | 'withdrawn' | 'expired';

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

export type JobStatus = 'open' | 'closed' | 'filled' | 'expired' | 'draft';

export interface Job {
  id: number;
  title: string;
  hospitalId: number;
  hospital?: Hospital;
  description: string;
  salary: number;
  duration: string;
  specialty: string;
  requirements: string;
  shiftTypeId: number;
  shiftType?: ShiftTypeDetail;
  status: JobStatus;
  postedAt: string;
  applications?: Application[];
}

export type ViewType = 'nurse' | 'hospital';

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
  specialties: Array<{ id: number; name: string; }>;
  shiftTypes: Array<{ id: number; name: string; }>;
}

export interface UserShiftType {
  id: number;
  userId: number;
  shiftTypeId: number;
  isPrimary: boolean;
  shiftType?: ShiftTypeDetail;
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