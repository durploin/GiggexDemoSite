import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp } from "lucide-react";
import JobCard from "@/components/JobCard";
import type { Job, JobResponse } from "@/lib/types";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface JobListProps {
  center: { lat: number; lng: number };
  radius: number;
  specialties: string[];
}

const SHIFT_TYPES = ["Day", "Evening", "Night", "Rotating"] as const;
type ShiftType = typeof SHIFT_TYPES[number] | "all";

function extractShiftType(title: string): typeof SHIFT_TYPES[number] | null {
  for (const shift of SHIFT_TYPES) {
    if (title.includes(`${shift} Shift`)) {
      return shift;
    }
  }
  return null;
}

export default function JobList({ center, radius, specialties }: JobListProps) {
  const [expandedJobs, setExpandedJobs] = useState<Set<number>>(new Set());
  const [selectedShift, setSelectedShift] = useState<ShiftType>("all");

  const { data: jobs = [], isLoading, error } = useQuery<JobResponse>({
    queryKey: [`/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}`],
  });

  // Filter jobs based on user's selected specialties and shift type
  const filteredJobs = jobs.filter(job => {
    const matchesSpecialty = specialties.length === 0 || specialties.includes(job.specialty);
    const matchesShift = selectedShift === "all" || extractShiftType(job.title) === selectedShift;
    return matchesSpecialty && matchesShift;
  });

  const toggleAll = () => {
    if (expandedJobs.size === filteredJobs.length) {
      setExpandedJobs(new Set());
    } else {
      setExpandedJobs(new Set(filteredJobs.map(job => job.id)));
    }
  };

  const getSpecialtiesDisplay = () => {
    if (specialties.length === 0) {
      return "All Specialties";
    }
    if (specialties.length > 2) {
      return `${specialties.length} Specialties`;
    }
    return specialties.join(", ");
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1">
        <div className="text-sm text-muted-foreground">
          {filteredJobs.length} {filteredJobs.length === 1 ? 'job' : 'jobs'} found • {getSpecialtiesDisplay()}
        </div>
        <div className="flex justify-between items-center">
          <div className="flex gap-2">
            <Select value={selectedShift} onValueChange={(value) => setSelectedShift(value as ShiftType)}>
              <SelectTrigger className="w-[140px] h-8">
                <SelectValue placeholder="Filter by shift" />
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
              variant="outline"
              size="sm"
              onClick={toggleAll}
              className="h-8"
            >
              {expandedJobs.size === filteredJobs.length ? (
                <>
                  <ChevronUp className="h-4 w-4 mr-1" />
                  Collapse All
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4 mr-1" />
                  Expand All
                </>
              )}
            </Button>
          </div>
        </div>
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