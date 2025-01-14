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
  distance?: number;
}

export type ShiftType = 'day' | 'night' | 'swing' | 'rotating' | 'call' | 'unknown';

export type ApplicationStatus = 'applied' | 'reviewing' | 'interviewed' | 'accepted' | 'rejected' | 'withdrawn';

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
  shiftType: ShiftType;
  status: JobStatus;
  postedAt: string;
  applications?: Application[];
}

export type ViewType = 'nurse' | 'hospital';

export const SHIFT_TYPES = ['day', 'night', 'swing', 'rotating', 'call'] as const;