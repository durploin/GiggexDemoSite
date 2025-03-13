import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin } from "lucide-react";
import JobCard from "@/components/JobCard";
import { useToast } from "@/hooks/use-toast";
import type { Job } from "@/lib/types";

interface JobListProps {
  lat?: number;
  lng?: number;
  radius?: number;
  specialty_id: number | null;
  shift_type_id: number | null;
  hospital_id: number | null;
  onJobsUpdate?: (count: number) => void;
  expandAll: boolean;
}

const JobList = ({
  lat,
  lng,
  radius = 50,
  specialty_id,
  shift_type_id,
  hospital_id,
  onJobsUpdate,
  expandAll,
}: JobListProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: applications = [] } = useQuery<{ jobId: number; status: string; id: number }[]>({
    queryKey: ['/api/applications/current'],
    staleTime: 30000,
  });

  const activeApplicationJobIds = new Set(
    applications
      .filter(app => app.status !== 'withdrawn')
      .map(app => app.jobId)
  );

  // Create query parameters object with only valid values
  const queryParams = {
    ...(lat && lng ? { lat: lat.toString(), lng: lng.toString(), radius: radius.toString() } : {}),
    ...(hospital_id ? { hospital_id: hospital_id.toString() } : {}),
    ...(specialty_id ? { specialty_id: specialty_id.toString() } : {}),
    ...(shift_type_id ? { shift_type_id: shift_type_id.toString() } : {})
  };

  const { data: jobs = [], isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: ['/api/jobs', queryParams],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      Object.entries(queryParams).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, value);
        }
      });

      const queryString = searchParams.toString();
      const response = await fetch(`/api/jobs${queryString ? `?${queryString}` : ''}`);
      if (!response.ok) {
        throw new Error('Failed to fetch jobs');
      }
      return response.json();
    },
    enabled: !!(lat && lng) || !!(hospital_id) || !!(specialty_id) || !!(shift_type_id)
  });

  useEffect(() => {
    onJobsUpdate?.(jobs.length);
  }, [jobs.length, onJobsUpdate]);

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
        throw new Error(await res.text());
      }

      return res.json();
    },
    onSuccess: (_, jobId) => {
      queryClient.invalidateQueries({ queryKey: ['/api/applications/current'] });
      toast({
        title: "Application Submitted",
        description: "Your application has been successfully submitted.",
      });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: "Application Failed",
        description: error instanceof Error ? error.message : "Failed to submit application",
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

  // Show empty state if no filters are active
  if (!lat && !lng && !hospital_id && !specialty_id && !shift_type_id) {
    return (
      <div className="flex flex-col items-center justify-center h-[400px] text-center text-muted-foreground">
        <MapPin className="h-12 w-12 mb-4 opacity-50" />
        <p className="max-w-[250px] text-sm">
          Select a location or use filters to view available jobs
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

  const filteredJobs = jobs.filter(job => !activeApplicationJobIds.has(job.id));

  if (filteredJobs.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
        No jobs found matching your criteria.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {filteredJobs.map((job: Job) => (
        <JobCard
          key={job.id}
          job={job}
          expandAll={expandAll}
          onApply={() => handleApply(job.id)}
          isApplying={applyMutation.isPending}
          hasApplied={activeApplicationJobIds.has(job.id)}
        />
      ))}
    </div>
  );
};

export default JobList;