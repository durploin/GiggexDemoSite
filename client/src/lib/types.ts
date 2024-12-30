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
}

export type ShiftType = 'day' | 'night' | 'swing' | 'rotating' | 'on_call';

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
  status: string;
  postedAt: string;
}

export type JobResponse = Job[];

export const SHIFT_TYPES = ['day', 'night', 'swing', 'rotating', 'on_call'] as const;