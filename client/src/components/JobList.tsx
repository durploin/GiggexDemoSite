import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp } from "lucide-react";
import JobCard from "@/components/JobCard";
import type { Job, JobResponse } from "@/lib/types";
import { useState, useMemo } from "react";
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

// Map of major city coordinates to their names
const MAJOR_CITIES = {
  "New York": { lat: 40.7128, lng: -74.0060 },
  "Boston": { lat: 42.3601, lng: -71.0589 },
  "Chicago": { lat: 41.8781, lng: -87.6298 },
  "Los Angeles": { lat: 34.0522, lng: -118.2437 },
  "Miami": { lat: 25.7617, lng: -80.1918 },
  "Houston": { lat: 29.7604, lng: -95.3698 },
  "San Francisco": { lat: 37.7749, lng: -122.4194 },
  "Seattle": { lat: 47.6062, lng: -122.3321 },
  "Denver": { lat: 39.7392, lng: -104.9903 },
  "Philadelphia": { lat: 39.9526, lng: -75.1652 },
  "Cleveland": { lat: 41.4993, lng: -81.6944 },
  "Rochester": { lat: 44.0225, lng: -92.4669 },
  "Nashville": { lat: 36.1447, lng: -86.8027 },
  "Baltimore": { lat: 39.2964, lng: -76.5926 }
};

function findNearestCity(lat: number, lng: number): string {
  let nearestCity = "Unknown Region";
  let shortestDistance = Infinity;

  for (const [cityName, coords] of Object.entries(MAJOR_CITIES)) {
    const distance = Math.sqrt(
      Math.pow(coords.lat - lat, 2) + Math.pow(coords.lng - lng, 2)
    );
    if (distance < shortestDistance) {
      shortestDistance = distance;
      nearestCity = cityName;
    }
  }

  return nearestCity;
}

export default function JobList({ center, radius, specialties }: JobListProps) {
  const [expandedJobs, setExpandedJobs] = useState<Set<number>>(new Set());
  const [selectedShift, setSelectedShift] = useState<ShiftType>("all");

  const { data: jobs = [], isLoading, error } = useQuery<JobResponse>({
    queryKey: [`/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}`],
  });

  // Calculate the current region name based on coordinates
  const currentRegion = useMemo(() => findNearestCity(center.lat, center.lng), [center]);

  // Filter jobs based on user's selected specialties and shift type
  const filteredJobs = jobs.filter(job => {
    const matchesSpecialty = specialties.length === 0 || specialties.includes(job.specialty);
    const matchesShift = selectedShift === "all" || job.title.includes(`${selectedShift} Shift`);
    return matchesSpecialty && matchesShift;
  });

  const toggleAll = () => {
    if (expandedJobs.size === filteredJobs.length) {
      setExpandedJobs(new Set());
    } else {
      setExpandedJobs(new Set(filteredJobs.map(job => job.id)));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">Job Selection</h1>
        <div className="space-y-1">
          <div className="h-6 w-48 bg-gray-100 rounded animate-pulse" />
          <div className="h-4 w-24 bg-gray-100 rounded animate-pulse" />
        </div>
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
      <div>
        <h1 className="text-xl font-semibold mb-4">Job Selection</h1>
        <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/10 text-destructive">
          Error loading jobs. Please try again later.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Job Selection</h1>
      <div>
        <h2 className="text-lg font-medium">Jobs in {currentRegion} ({radius} mile radius)</h2>
        <p className="text-sm text-muted-foreground">
          {specialties.length} {specialties.length === 1 ? 'Specialty' : 'Specialties'}
        </p>
      </div>

      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {filteredJobs.length} {filteredJobs.length === 1 ? 'job' : 'jobs'} found
        </p>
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