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
  onHospitalsFound?: (hospitals: Array<{ id: number; name: string }>) => void;
  onSpecialtiesFound?: (specialties: string[]) => void;
}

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
  onSpecialtiesFound
}: JobListProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [hiddenJobs, setHiddenJobs] = useState<Set<number>>(new Set());

  // Construct the jobs query URL based on search parameters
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

  // Extract unique hospitals and specialties
  useEffect(() => {
    if (jobs.length > 0) {
      const uniqueHospitals = Array.from(
        new Set(jobs.map(job => job.hospital?.id))
      ).map(hospitalId => {
        const hospital = jobs.find(job => job.hospital?.id === hospitalId)?.hospital;
        return hospital ? {
          id: hospital.id,
          name: hospital.name
        } : null;
      }).filter((hospital): hospital is { id: number; name: string } => hospital !== null)
        .sort((a, b) => a.name.localeCompare(b.name));

      onHospitalsFound?.(uniqueHospitals);

      // Get unique specialties and filter out any existing "All Specialties"
      const uniqueSpecialties = jobs
        .map(job => job.specialty)
        .filter((specialty, index, self) => 
          specialty !== "All Specialties" && 
          self.indexOf(specialty) === index
        )
        .sort();

      // Only add "All Specialties" at the beginning if it's not already there
      if (!uniqueSpecialties.includes("All Specialties")) {
        uniqueSpecialties.unshift("All Specialties");
      }

      onSpecialtiesFound?.(uniqueSpecialties);
    }
  }, [jobs, onHospitalsFound, onSpecialtiesFound]);

  const activeApplicationJobIds = new Set(
    applications
      .filter(app => app.status !== 'withdrawn')
      .map(app => app.jobId)
  );

  // Filter jobs based on current criteria
  const filteredJobs = jobs
    .filter((job: Job) => {
      // Match shift type
      const matchesShift = shiftType === "all" || job.shiftType === shiftType;

      // For specialty matching:
      // - If "All Specialties" is selected OR no specialties selected, show all jobs
      // - Otherwise, check if the job's specialty matches any selected specialty
      const showAllSpecialties = specialties.includes("All Specialties") || specialties.length === 0;
      const matchesSpecialty = showAllSpecialties || specialties.some(s =>
        job.specialty.toLowerCase().trim() === s.toLowerCase().trim()
      );

      const isAvailable = !activeApplicationJobIds.has(job.id);
      const isVisible = !hiddenJobs.has(job.id);
      const matchesHospital = !hospitalId ||
        hospitalId === "all" ||
        (job.hospital && job.hospital.id === parseInt(hospitalId.toString()));

      return matchesShift && matchesSpecialty && isAvailable && isVisible && matchesHospital;
    })
    .sort((a: Job, b: Job) => {
      if (a.hospital?.distance !== undefined && b.hospital?.distance !== undefined) {
        // If distances are equal, sort by salary
        if (a.hospital.distance === b.hospital.distance) {
          return Number(b.salary) - Number(a.salary);
        }
        return a.hospital.distance - b.hospital.distance;
      }
      // If no distances (shouldn't happen), sort by salary
      return Number(b.salary) - Number(a.salary);
    });

  // Update job count when filtered results change
  useEffect(() => {
    onJobsUpdate?.(filteredJobs.length);
  }, [filteredJobs.length, onJobsUpdate]);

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

  const handleApply = async (jobId: number) => {
    try {
      await applyMutation.mutateAsync(jobId);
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