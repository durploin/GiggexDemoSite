import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import JobCard from "@/components/JobCard";

interface JobListProps {
  center: { lat: number; lng: number };
  radius: number;
}

export default function JobList({ center, radius }: JobListProps) {
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: [`/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}`],
  });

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

  return (
    <div className="space-y-4">
      {jobs.map((job: any) => (
        <JobCard key={job.id} job={job} />
      ))}
    </div>
  );
}