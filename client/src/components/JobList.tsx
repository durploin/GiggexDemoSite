import { useEffect, useState } from "react";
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
  specialties?: string[];
  onJobsUpdate?: (count: number) => void;
  shiftTypeId?: string;
  expandAll: boolean;
  hospitalId?: number;
}

const JobList = ({
  lat,
  lng,
  radius = 50,
  specialties,
  onJobsUpdate,
  shiftTypeId,
  expandAll,
  hospitalId,
}: JobListProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [hiddenJobs, setHiddenJobs] = useState<Set<number>>(new Set());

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

  // Construct query parameters
  const buildQueryParams = () => {
    const params = new URLSearchParams();

    // Location parameters are required unless we're filtering by hospital
    if (!hospitalId && (!lat || !lng)) {
      console.log("DEBUG: Missing location parameters or hospital ID");
      return null;
    }

    if (lat && lng) {
      params.append('lat', lat.toString());
      params.append('lng', lng.toString());
      params.append('radius', radius.toString());
      console.log("DEBUG: Adding location parameters:", { lat, lng, radius });
    }

    if (hospitalId) {
      params.append('hospitalId', hospitalId.toString());
      console.log("DEBUG: Adding hospital filter:", hospitalId);
    }

    if (specialties?.length && specialties[0] !== "all") {
      params.append('specialty', specialties[0]);
      console.log("DEBUG: Adding specialty filter:", specialties[0]);
    }

    // Ensure shiftTypeId is properly handled
    if (shiftTypeId && shiftTypeId !== "all") {
      const shiftId = parseInt(shiftTypeId);
      if (!isNaN(shiftId)) {
        params.append('shiftTypeId', shiftId.toString());
        console.log("DEBUG: Adding shift type filter:", shiftId);
      }
    }

    return params;
  };

  // Build the query parameters
  const queryParams = buildQueryParams();
  const queryString = queryParams?.toString() || '';
  console.log("DEBUG: Final query string:", queryString);

  // Fetch jobs with filters
  const { data: jobs = [], isLoading: jobsLoading, error: jobsError } = useQuery<Job[]>({
    queryKey: [`/api/jobs${queryString ? `?${queryString}` : ''}`],
    enabled: !applicationsLoading && !!queryParams,
    retry: 3,
    staleTime: 30000,
    onError: (error) => {
      console.error("Failed to fetch jobs:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load jobs. Please try again later.",
      });
    }
  });

  console.log("DEBUG: Fetched jobs count:", jobs.length);
  if (jobs.length > 0) {
    console.log("DEBUG: Sample job:", jobs[0]);
  }

  // Update jobs count whenever filtered jobs change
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
        body: JSON.stringify({
          job_id: jobId,
          status: 'pending'
        })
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

  if (!queryParams) {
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
    console.error("Job fetch error:", jobsError);
    return (
      <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/10 text-destructive">
        Error loading jobs. Please try again later.
        {process.env.NODE_ENV === 'development' && (
          <pre className="mt-2 text-xs">{JSON.stringify(jobsError, null, 2)}</pre>
        )}
      </div>
    );
  }

  // Filter out jobs that have been applied to or hidden
  const filteredJobs = jobs.filter(job => {
    if (activeApplicationJobIds.has(job.id) || hiddenJobs.has(job.id)) {
      return false;
    }
    return true;
  });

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

export default JobList;