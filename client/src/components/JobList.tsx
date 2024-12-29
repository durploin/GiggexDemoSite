import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { MapPin } from "lucide-react";
import JobCard from "@/components/JobCard";
import type { Job, JobResponse } from "@/lib/types";
import { useState, useEffect } from "react";
import { useUser } from "@/hooks/use-user";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface JobListProps {
  center: { lat: number; lng: number } | null;
  radius: number;
  specialties: string[];
  onJobsUpdate?: (count: number) => void;
}

const SHIFT_TYPES = ["Day", "Evening", "Night", "Rotating"] as const;
type ShiftType = typeof SHIFT_TYPES[number] | "all";

export default function JobList({ center, radius, specialties, onJobsUpdate }: JobListProps) {
  const { user } = useUser();
  const [expandedJobs, setExpandedJobs] = useState<Set<number>>(new Set());
  const [selectedShift, setSelectedShift] = useState<ShiftType>(
    (user?.preferredShiftType || "all") as ShiftType
  );

  const { data: jobs = [], isLoading, error } = useQuery<JobResponse>({
    queryKey: [center ? `/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}` : null],
    enabled: !!center,
  });

  // Sort jobs by salary (highest first) and filter by shift type and specialty
  const filteredJobs = jobs
    .filter(job => {
      const matchesSpecialty = specialties.length === 0 || specialties.includes(job.specialty);
      const matchesShift = selectedShift === "all" || job.title.includes(`${selectedShift} Shift`);
      return matchesSpecialty && matchesShift;
    })
    .sort((a, b) => Number(b.salary) - Number(a.salary));

  useEffect(() => {
    onJobsUpdate?.(filteredJobs.length);
  }, [filteredJobs.length, onJobsUpdate]);

  const toggleAll = () => {
    if (expandedJobs.size === filteredJobs.length) {
      setExpandedJobs(new Set());
    } else {
      setExpandedJobs(new Set(filteredJobs.map(job => job.id)));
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

  const isAllExpanded = expandedJobs.size === filteredJobs.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Select value={selectedShift} onValueChange={(value) => setSelectedShift(value as ShiftType)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Shifts" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">All Shifts</SelectItem>
              {SHIFT_TYPES.map((shift) => (
                <SelectItem key={shift} value={shift}>
                  {shift} Shift
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button 
          variant="secondary" 
          size="sm"
          onClick={toggleAll}
          className="bg-primary hover:bg-primary/90 text-primary-foreground"
        >
          {isAllExpanded ? "Collapse All" : "Expand All"}
        </Button>
      </div>

      {filteredJobs.length === 0 ? (
        <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
          No jobs found matching your criteria. Try adjusting your search radius, specialty preferences, or shift type.
        </div>
      ) : (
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
      )}
    </div>
  );
}