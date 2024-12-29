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
  postedAt: string;
}

export type JobResponse = Job[];