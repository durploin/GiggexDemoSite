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
  hospitalId?: number | "all";
  onHospitalsFound?: (hospitals: Array<{ id: number; name: string; distance: number }>) => void;
}

// Function to check if coordinates are within the same city region
const isSameCity = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  return Math.abs(lat1 - lat2) < 0.1 && Math.abs(lng1 - lng2) < 0.1;
};

export default function JobList({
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
}: JobListProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [hiddenJobs, setHiddenJobs] = useState<Set<number>>(new Set());

  const jobsQueryKey = lat && lng
    ? [`/api/jobs?lat=${lat}&lng=${lng}&radius=${radius}${hospitalId && hospitalId !== "all" ? `&hospitalId=${hospitalId}` : ''}`]
    : ['/api/jobs'];

  const { data: jobs = [], isLoading: jobsLoading, error: jobsError } = useQuery<Job[]>({
    queryKey: jobsQueryKey,
    enabled: true,
    retry: 3,
    staleTime: 30000
  });

  const { data: applications = [] } = useQuery<{ jobId: number; status: string; id: number }[]>({
    queryKey: ['/api/applications/current'],
    enabled: type === 'nurse',
  });

  useEffect(() => {
    if (jobs.length > 0 && lat && lng) {
      // Filter hospitals to only include those in the current city region
      const uniqueHospitals = Array.from(
        new Set(
          jobs
            .filter(job => 
              job.hospital && 
              job.hospital.location && // Ensure hospital has location data
              isSameCity(
                lat,
                lng,
                job.hospital.location.lat,
                job.hospital.location.lng
              )
            )
            .map(job => job.hospital?.id)
        )
      )
      .map(hospitalId => {
        const hospital = jobs.find(job => job.hospital?.id === hospitalId)?.hospital;
        return hospital ? {
          id: hospital.id,
          name: hospital.name,
          distance: hospital.distance || 0
        } : null;
      })
      .filter((hospital): hospital is { id: number; name: string; distance: number } => 
        hospital !== null
      )
      .sort((a, b) => a.distance - b.distance);

      onHospitalsFound?.(uniqueHospitals);
    } else {
      // If no location is selected or no jobs, reset hospitals list
      onHospitalsFound?.([]);
    }
  }, [jobs, onHospitalsFound, lat, lng]);

  const activeApplicationJobIds = new Set(
    applications
      .filter(app => app.status !== 'withdrawn')
      .map(app => app.jobId)
  );

  const filteredJobs = jobs
    .filter((job: Job) => {
      const matchesShift = shiftType === "all" || job.shiftType === shiftType;

      // Show all jobs if specialties array has "all" as its only item
      const showAllSpecialties = specialties.length === 1 && specialties[0] === "all";
      const matchesSpecialty = showAllSpecialties || (job.specialty && specialties.includes(job.specialty));

      // Remove jobs that have been applied to
      const isAvailable = !activeApplicationJobIds.has(job.id);
      const isVisible = !hiddenJobs.has(job.id);
      const matchesHospital = !hospitalId ||
        hospitalId === "all" ||
        (job.hospital && job.hospital.id === parseInt(hospitalId.toString()));

      // Check if job is in the same city region
      const isInSelectedCity = !lat || !lng || (
        job.hospital?.location &&
        isSameCity(
          lat,
          lng,
          job.hospital.location.lat,
          job.hospital.location.lng
        )
      );

      return matchesShift && matchesSpecialty && isAvailable && isVisible && matchesHospital && isInSelectedCity;
    })
    .sort((a: Job, b: Job) => {
      // Primary sort by salary (highest first)
      const salaryDiff = Number(b.salary) - Number(a.salary);
      if (salaryDiff !== 0) return salaryDiff;

      // Secondary sort by distance if available
      if (a.hospital?.distance !== undefined && b.hospital?.distance !== undefined) {
        return a.hospital.distance - b.hospital.distance;
      }
      return 0;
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

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.message || 'Failed to submit application');
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/applications/current'] });
      toast({
        title: "Application Submitted",
        description: "Your application has been successfully submitted.",
      });
    },
    onError: (error) => {
      let errorMessage = error instanceof Error ? error.message : "Failed to submit application";
      if (errorMessage.includes("Already applied")) {
        errorMessage = "You have already applied for this job";
      }

      toast({
        variant: "destructive",
        title: "Application Failed",
        description: errorMessage,
      });
    },
  });

  const handleNotInterested = (jobId: number) => {
    setHiddenJobs(prev => new Set([...Array.from(prev), jobId]));
    toast({
      title: "Job Hidden",
      description: "This job has been removed from your search results.",
    });
  };

  const handleApply = async (jobId: number) => {
    try {
      await applyMutation.mutateAsync(jobId);
      // After successful application, refresh the jobs list
      queryClient.invalidateQueries({ queryKey: jobsQueryKey });
    } catch (error) {
      console.error('Failed to apply:', error);
    }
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

  if (jobsLoading) {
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
}