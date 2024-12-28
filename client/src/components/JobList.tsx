import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp } from "lucide-react";
import JobCard from "@/components/JobCard";
import type { Job, JobResponse } from "@/lib/types";
import { useState } from "react";

interface JobListProps {
  center: { lat: number; lng: number };
  radius: number;
  specialties: string[];
}

export default function JobList({ center, radius, specialties }: JobListProps) {
  const [expandedJobs, setExpandedJobs] = useState<Set<number>>(new Set());
  const { data: jobs = [], isLoading, error } = useQuery<JobResponse>({
    queryKey: [`/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}`],
  });

  // Filter jobs based on user's selected specialties
  const filteredJobs = jobs.filter(job => 
    specialties.length === 0 || specialties.includes(job.specialty)
  );

  const toggleAll = (expand: boolean) => {
    if (expand) {
      setExpandedJobs(new Set(filteredJobs.map(job => job.id)));
    } else {
      setExpandedJobs(new Set());
    }
  };

  if (isLoading) {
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

  if (error) {
    return (
      <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/10 text-destructive">
        Error loading jobs. Please try again later.
      </div>
    );
  }

  if (filteredJobs.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
        No jobs found matching your criteria. Try adjusting your search radius or specialty preferences.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <span className="text-sm text-muted-foreground">
          {filteredJobs.length} {filteredJobs.length === 1 ? 'job' : 'jobs'} found
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => toggleAll(true)}
            className="h-8"
          >
            <ChevronDown className="h-4 w-4 mr-1" />
            Expand All
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => toggleAll(false)}
            className="h-8"
          >
            <ChevronUp className="h-4 w-4 mr-1" />
            Collapse All
          </Button>
        </div>
      </div>
      <div className="space-y-4">
        {filteredJobs.map((job: Job) => (
          <JobCard 
            key={job.id} 
            job={job}
            isExpanded={expandedJobs.has(job.id)}
            onToggle={(expanded) => {
              const newExpandedJobs = new Set(expandedJobs);
              if (expanded) {
                newExpandedJobs.add(job.id);
              } else {
                newExpandedJobs.delete(job.id);
              }
              setExpandedJobs(newExpandedJobs);
            }}
          />
        ))}
      </div>
    </div>
  );
}