import { Card } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { ChartPie, Building2, DollarSign, MapPin, Loader2 } from "lucide-react";

interface JobStatsProps {
  center: { lat: number; lng: number };
  radius: number;
}

export default function JobStats({ center, radius }: JobStatsProps) {
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: [`/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}`],
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Calculate statistics
  const totalJobs = jobs.length;
  const uniqueHospitals = new Set(jobs.map((job: any) => job.hospital)).size;
  const averageSalary = jobs.reduce((acc: number, job: any) => acc + job.salary, 0) / totalJobs;
  const specialtyCounts = jobs.reduce((acc: Record<string, number>, job: any) => {
    acc[job.specialty] = (acc[job.specialty] || 0) + 1;
    return acc;
  }, {});
  const topSpecialties = Object.entries(specialtyCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3);

  return (
    <div className="grid grid-cols-2 gap-4">
      <Card className="p-4 flex items-center space-x-4">
        <div className="p-3 rounded-full bg-blue-100">
          <ChartPie className="h-5 w-5 text-blue-600" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Total Jobs</p>
          <p className="text-2xl font-bold">{totalJobs}</p>
        </div>
      </Card>

      <Card className="p-4 flex items-center space-x-4">
        <div className="p-3 rounded-full bg-green-100">
          <Building2 className="h-5 w-5 text-green-600" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Hospitals</p>
          <p className="text-2xl font-bold">{uniqueHospitals}</p>
        </div>
      </Card>

      <Card className="p-4 flex items-center space-x-4">
        <div className="p-3 rounded-full bg-yellow-100">
          <DollarSign className="h-5 w-5 text-yellow-600" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Avg Salary</p>
          <p className="text-2xl font-bold">${Math.round(averageSalary).toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">per week</p>
        </div>
      </Card>

      <Card className="p-4 flex items-center space-x-4">
        <div className="p-3 rounded-full bg-purple-100">
          <MapPin className="h-5 w-5 text-purple-600" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Top Specialties</p>
          <div className="space-y-1">
            {topSpecialties.map(([specialty, count]) => (
              <p key={specialty} className="text-sm">
                {specialty}: {count}
              </p>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
