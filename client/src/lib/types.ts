export interface Job {
  id: number;
  title: string;
  hospital: string;
  description: string;
  location: {
    lat: number;
    lng: number;
  };
  salary: number;
  duration: string;
  specialty: string;
  requirements: string;
  postedAt: string;
}

export type JobResponse = Job[];
