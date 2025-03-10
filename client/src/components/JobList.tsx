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
  specialtyId?: number;
  shiftTypeId?: number;
  hospitalId?: number;
  onJobsUpdate?: (count: number) => void;
  expandAll: boolean;
}

const JobList = ({
  lat,
  lng,
  radius = 50,
  specialtyId,
  shiftTypeId,
  hospitalId,
  onJobsUpdate,
  expandAll,
}: JobListProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [hiddenJobs, setHiddenJobs] = useState<Set<number>>(new Set());

  const { data: applications = [] } = useQuery<{ jobId: number; status: string; id: number }[]>({
    queryKey: ['/api/applications/current'],
    staleTime: 30000,
  });

  const activeApplicationJobIds = new Set(
    applications
      .filter(app => app.status !== 'withdrawn')
      .map(app => app.jobId)
  );

  const buildQueryParams = () => {
    const params = new URLSearchParams();

    if (!hospitalId && (!lat || !lng)) {
      return null;
    }

    if (lat && lng) {
      params.append('lat', lat.toString());
      params.append('lng', lng.toString());
      params.append('radius', radius.toString());
    }

    // Log filter values before adding to params
    console.log('Filter values:', {
      hospitalId,
      specialtyId,
      shiftTypeId
    });

    if (hospitalId) {
      params.append('hospitalId', hospitalId.toString());
    }

    if (specialtyId) {
      params.append('specialtyId', specialtyId.toString());
    }

    if (shiftTypeId) {
      params.append('shiftTypeId', shiftTypeId.toString());
    }

    // Log final query parameters
    const finalParams = Object.fromEntries(params.entries());
    console.log('Filter query params:', finalParams);
    return params;
  };

  const queryParams = buildQueryParams();
  const apiUrl = `/api/jobs${queryParams ? `?${queryParams}` : ''}`;

  // Log complete API URL
  console.log('Making API request to:', apiUrl);

  const { data: jobs = [], isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: [apiUrl],
    enabled: !!queryParams,
    onSuccess: (data) => {
      console.log('API response:', {
        count: data.length,
        sample: data[0],
        filters: {
          hospitalId,
          specialtyId,
          shiftTypeId
        }
      });
    }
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
      setHiddenJobs(prev => new Set([...Array.from(prev), jobId]));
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

  const filteredJobs = jobs.filter(job => {
    if (activeApplicationJobIds.has(job.id) || hiddenJobs.has(job.id)) {
      return false;
    }
    return true;
  });

  if (filteredJobs.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
        No jobs found matching your criteria.
      </div>
    );
  }

  return (
    <div className="space-y-4">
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
    </div>
  );
};

export default JobList;