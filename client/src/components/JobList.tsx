import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin } from "lucide-react";
import JobCard from "@/components/JobCard";
import type { Job } from "@/lib/types";

interface JobListProps {
  center: { lat: number; lng: number } | null;
  radius: number;
  specialties: string[];
  onJobsUpdate?: (count: number) => void;
  shiftType: string;
  expandAll: boolean;
}

export default function JobList({ 
  center, 
  radius, 
  specialties, 
  onJobsUpdate,
  shiftType,
  expandAll
}: JobListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollPositionRef = useRef(0);
  const [expandedJobs, setExpandedJobs] = useState<Set<number>>(new Set());

  const { data: jobs = [], isLoading, error } = useQuery<Job[]>({
    queryKey: [center ? `/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}` : null],
    enabled: !!center,
  });

  // Filter jobs by shift type and specialty
  const filteredJobs = jobs
    .filter((job: Job) => {
      const matchesShift = shiftType === "all" || job.title.includes(shiftType);
      const matchesSpecialty = specialties.length === 0 || specialties.includes(job.specialty);
      return matchesShift && matchesSpecialty;
    })
    .sort((a: Job, b: Job) => Number(b.salary) - Number(a.salary));

  useEffect(() => {
    onJobsUpdate?.(filteredJobs.length);
  }, [filteredJobs.length, onJobsUpdate]);

  // Handle expandAll changes
  useEffect(() => {
    if (expandAll) {
      setExpandedJobs(new Set(filteredJobs.map(job => job.id)));
    } else {
      setExpandedJobs(new Set());
    }
  }, [expandAll, filteredJobs]);

  // Save scroll position before update
  useEffect(() => {
    if (scrollRef.current) {
      scrollPositionRef.current = scrollRef.current.scrollTop;
    }
  }, [shiftType]);

  // Restore scroll position after update
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollPositionRef.current;
    }
  }, [filteredJobs]);

  const handleToggleJob = (jobId: number) => {
    setExpandedJobs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(jobId)) {
        newSet.delete(jobId);
      } else {
        newSet.add(jobId);
      }
      return newSet;
    });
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

  return (
    <div ref={scrollRef} className="space-y-4 overflow-y-auto h-full">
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
              isExpanded={expandedJobs.has(job.id)}
              onToggle={() => handleToggleJob(job.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}