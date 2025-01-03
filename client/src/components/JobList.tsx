import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin } from "lucide-react";
import JobCard from "@/components/JobCard";
import { useToast } from "@/hooks/use-toast";
import type { Job } from "@/lib/types";

interface JobListProps {
  center: { lat: number; lng: number } | null;
  radius: number;
  specialties: string[];
  onJobsUpdate?: (count: number) => void;
  shiftType: string;
  expandAll: boolean;
  type?: 'nurse' | 'hospital';
  hospitalId?: number | "all";  // Changed to accept number instead of string
}

export default function JobList({
  center,
  radius,
  specialties,
  onJobsUpdate,
  shiftType,
  expandAll,
  type = 'nurse',
  hospitalId
}: JobListProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [hiddenJobs, setHiddenJobs] = useState<Set<number>>(new Set());

  // Construct the jobs query URL based on search parameters
  const jobsQueryKey = center
    ? [`/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}`]
    : ['/api/jobs'];

  const { data: jobs = [], isLoading: jobsLoading, error: jobsError } = useQuery<Job[]>({
    queryKey: jobsQueryKey,
    enabled: type === 'nurse' ? !!center : true,
  });

  const { data: applications = [] } = useQuery<{ jobId: number; status: string; id: number }[]>({
    queryKey: ['/api/applications/current'],
    enabled: type === 'nurse',
  });

  const activeApplicationJobIds = new Set(
    applications
      .filter(app => app.status !== 'withdrawn')
      .map(app => app.jobId)
  );

  const applyMutation = useMutation({
    mutationFn: async (jobId: number) => {
      const res = await fetch(`/api/jobs/${jobId}/apply`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        const error = await res.text();
        throw new Error(error);
      }

      return res.json();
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

  const filteredJobs = jobs
    .filter((job: Job) => {
      if (type === 'hospital') return true;

      const matchesShift = shiftType === "all" || job.shiftType === shiftType;
      const matchesSpecialty = !specialties?.length ||
        specialties.some(specialty =>
          job.specialty.toLowerCase() === specialty.toLowerCase()
        );
      const isAvailable = !activeApplicationJobIds.has(job.id);
      const isVisible = !hiddenJobs.has(job.id);

      // Debug logging for hospital filtering
      console.log('Filtering job:', {
        jobId: job.id,
        hospitalId: job.hospital?.id,
        selectedHospitalId: hospitalId,
        matchesHospital: !hospitalId || 
          hospitalId === "all" || 
          (job.hospital && job.hospital.id === hospitalId)
      });

      const matchesHospital = !hospitalId || 
        hospitalId === "all" || 
        (job.hospital && job.hospital.id === hospitalId);

      return matchesShift && matchesSpecialty && isAvailable && isVisible && matchesHospital;
    })
    .sort((a: Job, b: Job) => {
      // Sort by hospital distance if available, otherwise by salary
      if (a.hospital?.distance !== undefined && b.hospital?.distance !== undefined) {
        return a.hospital.distance - b.hospital.distance;
      }
      return Number(b.salary) - Number(a.salary);
    });

  useEffect(() => {
    onJobsUpdate?.(filteredJobs.length);
  }, [filteredJobs.length, onJobsUpdate]);

  const handleApply = async (jobId: number) => {
    try {
      await applyMutation.mutateAsync(jobId);
    } catch (error) {
      console.error('Failed to apply:', error);
    }
  };

  if (!center && type === 'nurse') {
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
              viewType={type}
            />
          ))}
        </div>
      )}
    </div>
  );
}