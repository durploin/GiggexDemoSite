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
}

export default function JobList({ center, radius }: JobListProps) {
  const [expandedJobs, setExpandedJobs] = useState<Set<number>>(new Set());
  const { data: jobs = [], isLoading, error } = useQuery<JobResponse>({
    queryKey: [`/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}`],
  });

  const toggleAll = (expand: boolean) => {
    if (expand) {
      setExpandedJobs(new Set(jobs.map(job => job.id)));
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

  if (jobs.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
        No jobs found in this area. Try adjusting your search radius.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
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
      <div className="space-y-4">
        {jobs.map((job: Job) => (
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