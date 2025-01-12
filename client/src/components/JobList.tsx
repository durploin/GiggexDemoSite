import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin } from "lucide-react";
import JobCard from "@/components/JobCard";
import { useToast } from "@/hooks/use-toast";
import type { Job, ViewType } from "@/lib/types";
import { AnimatePresence } from "framer-motion";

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
  const [animatingJobId, setAnimatingJobId] = useState<number | null>(null);

  // Construct the query URL with all filters
  const selectedSpecialty = specialties[0];
  const jobsQueryKey = [
    lat && lng
      ? `/api/jobs?lat=${lat}&lng=${lng}&radius=${radius}${
          hospitalId ? `&hospitalId=${hospitalId}` : ''
        }${
          selectedSpecialty !== "all" ? `&specialty=${encodeURIComponent(selectedSpecialty)}` : ''
        }${
          shiftType !== "all" ? `&shiftType=${shiftType}` : ''
        }`
      : '/api/jobs'
  ];

  const { data: jobs = [], isLoading: jobsLoading, error: jobsError } = useQuery<Job[]>({
    queryKey: jobsQueryKey,
    enabled: true,
    retry: 3,
    staleTime: 30000
  });

  // Get current user's applications
  const { data: applications = [], isLoading: applicationsLoading } = useQuery<{ jobId: number; status: string; id: number }[]>({
    queryKey: ['/api/applications/current'],
    enabled: true,
    staleTime: 30000,
  });

  // Create a set of all job IDs that have active applications
  const activeApplicationJobIds = new Set(
    applications
      .filter(app => app.status !== 'withdrawn')
      .map(app => app.jobId)
  );

  // Update hospitals list only when location or jobs change
  useEffect(() => {
    if (onHospitalsFound && lat && lng && jobs.length > 0) {
      const uniqueHospitals = new Map<number, { id: number; name: string; distance: number }>();

      jobs.forEach(job => {
        if (job.hospital) {
          const { id, name, location } = job.hospital;
          if (!uniqueHospitals.has(id) && location) {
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

  // Filter the jobs based on specialty and other criteria
  const filteredJobs = jobs
    .filter((job: Job) => {
      // Check if job is hidden
      if (hiddenJobs.has(job.id)) return false;

      // Check if job has been applied to
      if (activeApplicationJobIds.has(job.id)) return false;

      // Check specialty filter
      if (selectedSpecialty !== "all") {
        const jobSpecialty = typeof job.specialty === 'string' ? job.specialty : job.specialty?.name;
        if (jobSpecialty !== selectedSpecialty) return false;
      }

      return true;
    })
    .sort((a: Job, b: Job) => {
      // Primary sort by salary (highest first)
      const salaryDiff = Number(b.salary) - Number(a.salary);
      if (salaryDiff !== 0) return salaryDiff;

      // Secondary sort by posted date (newest first)
      return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
    });

  useEffect(() => {
    onJobsUpdate?.(filteredJobs.length);
  }, [filteredJobs.length, onJobsUpdate]);

  const applyMutation = useMutation({
    mutationFn: async (jobId: number) => {
      if (activeApplicationJobIds.has(jobId)) {
        throw new Error("You have already applied for this job");
      }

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
      queryClient.invalidateQueries({ queryKey: jobsQueryKey });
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

  const handleNotInterested = (jobId: number) => {
    setHiddenJobs(prev => new Set([...Array.from(prev), jobId]));
    toast({
      title: "Job Hidden",
      description: "This job has been removed from your search results.",
    });
  };

  const handleApply = async (jobId: number) => {
    try {
      setAnimatingJobId(jobId);
      await applyMutation.mutateAsync(jobId);
    } catch (error) {
      setAnimatingJobId(null);
      console.error('Failed to apply:', error);
    }
  };

  const handleApplyAnimationComplete = (jobId: number) => {
    if (animatingJobId === jobId) {
      setHiddenJobs(prev => new Set([...Array.from(prev), jobId]));
      setAnimatingJobId(null);
      // Refresh applications list
      queryClient.invalidateQueries({ queryKey: ['/api/applications/current'] });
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
          <AnimatePresence mode="popLayout">
            {filteredJobs.map((job: Job) => (
              <JobCard
                key={job.id}
                job={job}
                expandAll={expandAll}
                onApply={() => handleApply(job.id)}
                onNotInterested={() => handleNotInterested(job.id)}
                isApplying={applyMutation.isPending && animatingJobId === job.id}
                hasApplied={activeApplicationJobIds.has(job.id)}
                onApplyAnimationComplete={() => handleApplyAnimationComplete(job.id)}
                animate={animatingJobId === job.id}
              />
            ))}
          </AnimatePresence>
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