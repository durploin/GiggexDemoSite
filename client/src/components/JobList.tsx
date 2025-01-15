import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin } from "lucide-react";
import JobCard from "@/components/JobCard";
import { useToast } from "@/hooks/use-toast";
import type { Job, ViewType } from "@/lib/types";

interface JobListProps {
  lat?: number;
  lng?: number;
  radius?: number;
  specialties: string[];
  onJobsUpdate?: (count: number) => void;
  shiftType: string;
  expandAll: boolean;
  type?: ViewType;
  hospitalId?: number;
  onHospitalsFound?: (hospitals: Array<{ id: number; name: string; distance: number }>) => void;
}

const JobList = ({
  lat,
  lng,
  radius = 50,
  specialties,
  onJobsUpdate,
  shiftType,
  expandAll,
  type = 'nurse',
  hospitalId,
  onHospitalsFound,
}: JobListProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [hiddenJobs, setHiddenJobs] = useState<Set<number>>(new Set());

  // Fetch hospitals to determine regions dynamically
  const { data: hospitals = [] } = useQuery<Array<{ id: number; name: string; location: { lat: number; lng: number } }>>({
    queryKey: ['/api/hospitals'],
    enabled: true,
    staleTime: 30000,
  });

  // Get nearest hospital based on coordinates to determine region
  const determineRegion = (coords: { lat: number; lng: number }) => {
    if (!coords || !hospitals.length) return undefined;

    // Find the nearest hospital to determine the region
    let nearestHospital = hospitals[0];
    let minDistance = calculateDistance(
      coords.lat,
      coords.lng,
      nearestHospital.location.lat,
      nearestHospital.location.lng
    );

    hospitals.forEach(hospital => {
      const distance = calculateDistance(
        coords.lat,
        coords.lng,
        hospital.location.lat,
        hospital.location.lng
      );
      if (distance < minDistance) {
        minDistance = distance;
        nearestHospital = hospital;
      }
    });

    return nearestHospital.name;
  };

  // Get current region based on coordinates
  const currentRegion = lat && lng ? determineRegion({ lat, lng }) : undefined;

  // Construct the query URL with all filters
  const selectedSpecialty = specialties[0];
  const jobsQueryKey = [
    currentRegion
      ? `/api/jobs?region=${encodeURIComponent(currentRegion)}${
          hospitalId ? `&hospitalId=${hospitalId}` : ''
        }${
          selectedSpecialty !== "all" ? `&specialty=${encodeURIComponent(selectedSpecialty)}` : ''
        }${
          shiftType !== "all" ? `&shiftType=${shiftType}` : ''
        }`
      : '/api/jobs'
  ];

  // First fetch applications to know which jobs to filter out
  const { data: applications = [], isLoading: applicationsLoading } = useQuery<{ jobId: number; status: string; id: number }[]>({
    queryKey: ['/api/applications/current'],
    staleTime: 30000,
  });

  // Create a set of job IDs that have active applications
  const activeApplicationJobIds = new Set(
    applications
      .filter(app => app.status !== 'withdrawn')
      .map(app => app.jobId)
  );

  // Then fetch jobs after we have applications data
  const { data: jobs = [], isLoading: jobsLoading, error: jobsError } = useQuery<Job[]>({
    queryKey: jobsQueryKey,
    enabled: !applicationsLoading, // Only fetch jobs after applications are loaded
    retry: 3,
    staleTime: 30000
  });

  // Update hospitals list only when location or jobs change
  useEffect(() => {
    if (onHospitalsFound && lat && lng && jobs.length > 0) {
      const uniqueHospitals = new Map<number, { id: number; name: string; distance: number }>();

      jobs.forEach(job => {
        if (job.hospital?.location) {
          const { id, name, location } = job.hospital;
          if (!uniqueHospitals.has(id)) {
            const distance = calculateDistance(
              lat,
              lng,
              location.lat,
              location.lng
            );
            uniqueHospitals.set(id, { id, name, distance });
          }
        }
      });

      const hospitalArray = Array.from(uniqueHospitals.values())
        .sort((a, b) => a.distance - b.distance);

      onHospitalsFound(hospitalArray);
    }
  }, [lat, lng, jobs, onHospitalsFound]);

  // Filter out jobs that have been applied to or hidden
  const filteredJobs = jobs.filter((job: Job) => {
    // First check if job has an active application
    if (activeApplicationJobIds.has(job.id)) {
      return false;
    }

    // Then check if job is hidden
    if (hiddenJobs.has(job.id)) {
      return false;
    }

    // Check specialty filter
    if (selectedSpecialty !== "all") {
      const jobSpecialty = typeof job.specialty === 'string' ? job.specialty : job.specialty?.name;
      if (jobSpecialty !== selectedSpecialty) {
        return false;
      }
    }

    // Check shift type filter
    if (shiftType !== "all") {
      const jobShiftType = job.shiftType.toLowerCase();
      const selectedShiftType = shiftType === "on_call" ? "call" : shiftType.toLowerCase();
      if (jobShiftType !== selectedShiftType) {
        return false;
      }
    }

    return true;
  });

  useEffect(() => {
    onJobsUpdate?.(filteredJobs.length);
  }, [filteredJobs.length, onJobsUpdate]);

  const applyMutation = useMutation({
    mutationFn: async (jobId: number) => {
      const res = await fetch(`/api/jobs/${jobId}/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText);
      }

      return res.json();
    },
    onSuccess: (_, jobId) => {
      setHiddenJobs(prev => new Set([...Array.from(prev), jobId]));
      queryClient.invalidateQueries({ queryKey: ['/api/applications/current'] });
      toast({
        title: "Application Submitted",
        description: "Your application has been successfully submitted.",
      });
    },
    onError: (error) => {
      let errorMessage = error instanceof Error ? error.message : "Failed to submit application";
      toast({
        variant: "destructive",
        title: "Application Failed",
        description: errorMessage,
      });
    },
  });

  const handleApply = async (jobId: number) => {
    try {
      await applyMutation.mutateAsync(jobId);
    } catch (error) {
      console.error('Failed to apply:', error);
    }
  };

  const handleNotInterested = (jobId: number) => {
    setHiddenJobs(prev => new Set([...Array.from(prev), jobId]));
    toast({
      title: "Job Hidden",
      description: "This job has been removed from your search results.",
    });
  };

  if (!lat && !lng && type === 'nurse') {
    return (
      <div className="flex flex-col items-center justify-center h-[400px] text-center text-muted-foreground">
        <MapPin className="h-12 w-12 mb-4 opacity-50" />
        <p className="max-w-[250px] text-sm">
          Select a location on the map to view available jobs
        </p>
      </div>
    );
  }

  if (jobsLoading || applicationsLoading) {
    return (
      <div className="space-y-4">
        {Array(3).fill(0).map((_, i) => (
          <div key={i} className="p-4 rounded-lg border">
            <Skeleton className="h-6 w-3/4 mb-2" />
            <Skeleton className="h-4 w-1/2 mb-4" />
            <Skeleton className="h-20 w-full" />
          </div>
        ))}
      </div>
    );
  }

  if (jobsError) {
    return (
      <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/10 text-destructive">
        Error loading jobs. Please try again later.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {filteredJobs.length === 0 ? (
        <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
          No jobs found matching your criteria.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredJobs.map((job: Job) => (
            <JobCard
              key={job.id}
              job={job}
              expandAll={expandAll}
              onApply={() => handleApply(job.id)}
              onNotInterested={() => handleNotInterested(job.id)}
              isApplying={applyMutation.isPending}
              hasApplied={activeApplicationJobIds.has(job.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// Helper function to calculate distance between two points
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3959; // Radius of the earth in miles
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in miles
}

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}

export default JobList;