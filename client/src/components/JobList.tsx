import { useEffect } from "react";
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
}

export default function JobList({
  center,
  radius,
  specialties,
  onJobsUpdate,
  shiftType,
  expandAll,
  type = 'nurse'
}: JobListProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch jobs based on location and radius for nurses, or all jobs for hospital staff
  const { data: jobs = [], isLoading: jobsLoading, error: jobsError } = useQuery<Job[]>({
    queryKey: [type === 'nurse' ? 
      center ? `/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}` : null :
      '/api/jobs'
    ],
    enabled: type === 'nurse' ? !!center : true,
  });

  // Fetch user's current applications to check which jobs they've already applied to
  const { data: applications = [] } = useQuery<{ jobId: number; status: string; id: number }[]>({
    queryKey: ['/api/applications/current'],
    enabled: type === 'nurse', // Only fetch applications for nurses
  });

  // Only consider active applications (not withdrawn) when checking if applied
  const appliedJobIds = new Set(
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
      // Handle specific error cases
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

  const withdrawMutation = useMutation({
    mutationFn: async (applicationId: number) => {
      const res = await fetch(`/api/applications/${applicationId}/withdraw`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/applications/current'] });
      toast({
        title: "Application Withdrawn",
        description: "Your application has been withdrawn successfully.",
      });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: "Withdrawal Failed",
        description: error instanceof Error ? error.message : "Failed to withdraw application",
      });
    },
  });

  // Filter jobs by shift type and specialty for nurses only
  const filteredJobs = jobs
    .filter((job: Job) => {
      if (type === 'hospital') return true; // No filtering for hospital view

      const matchesShift = shiftType === "all" || job.shiftType === shiftType;
      const matchesSpecialty = !specialties?.length ||
        specialties.some(specialty =>
          job.specialty.toLowerCase() === specialty.toLowerCase()
        );
      return matchesShift && matchesSpecialty;
    })
    .sort((a: Job, b: Job) => Number(b.salary) - Number(a.salary));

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

  const handleWithdraw = async (jobId: number) => {
    const application = applications.find(app => app.jobId === jobId);
    if (!application) return;

    try {
      await withdrawMutation.mutateAsync(application.id);
    } catch (error) {
      console.error('Failed to withdraw:', error);
    }
  };

  if (!center) {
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
          {filteredJobs.map((job: Job) => {
            // Job is only considered "applied to" if there's an active (non-withdrawn) application
            const hasApplied = appliedJobIds.has(job.id);
            // Get application status if it exists and is not withdrawn
            const applicationStatus = applications
              .find(app => app.jobId === job.id && app.status !== 'withdrawn')?.status;

            return (
              <JobCard
                key={job.id}
                job={job}
                expandAll={expandAll}
                onApply={() => handleApply(job.id)}
                onWithdraw={() => handleWithdraw(job.id)}
                isApplying={applyMutation.isPending}
                hasApplied={type === 'nurse' && hasApplied}
                applicationStatus={applicationStatus}
                type={type}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}