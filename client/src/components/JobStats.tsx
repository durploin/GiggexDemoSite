import { Card } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { ChartPie, Building2, DollarSign, MapPin, Loader2 } from "lucide-react";

interface Job {
  id: number;
  title: string;
  hospital: string;
  salary: number;
  duration: string;
  specialty: string;
  location: { lat: number; lng: number };
}

interface JobStatsProps {
  center: { lat: number; lng: number };
  radius: number;
}

export default function JobStats({ center, radius }: JobStatsProps) {
  const { data: jobs = [], isLoading } = useQuery<Job[]>({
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
  const uniqueHospitals = new Set(jobs.map(job => job.hospital)).size;
  const averageSalary = Math.round(
    jobs.reduce((acc, job) => acc + job.salary, 0) / (totalJobs || 1)
  ).toLocaleString('en-US', {
    style: 'decimal',
    maximumFractionDigits: 0,
  });
  const specialtyCounts = jobs.reduce((acc: Record<string, number>, job) => {
    acc[job.specialty] = (acc[job.specialty] || 0) + 1;
    return acc;
  }, {});
  const topSpecialties = Object.entries(specialtyCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([specialty, count]) => `${specialty}: ${count}`);

  const stats = [
    {
      title: "Total Jobs",
      value: totalJobs,
      Icon: ChartPie,
      iconColor: "text-blue-600",
      bgColor: "bg-blue-100"
    },
    {
      title: "Hospitals",
      value: uniqueHospitals,
      Icon: Building2,
      iconColor: "text-green-600",
      bgColor: "bg-green-100"
    },
    {
      title: "Avg Salary",
      value: `$${averageSalary}`,
      subtext: "per week",
      Icon: DollarSign,
      iconColor: "text-yellow-600",
      bgColor: "bg-yellow-100"
    },
    {
      title: "Top Specialties",
      value: topSpecialties,
      Icon: MapPin,
      iconColor: "text-purple-600",
      bgColor: "bg-purple-100"
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-4">
      {stats.map((stat, index) => (
        <Card key={stat.title} className="p-4 flex items-center space-x-4">
          <div className={`p-3 rounded-full ${stat.bgColor}`}>
            <stat.Icon className={`h-5 w-5 ${stat.iconColor}`} />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
            {Array.isArray(stat.value) ? (
              <div className="space-y-1">
                {stat.value.map((item, i) => (
                  <p key={i} className="text-sm">{item}</p>
                ))}
              </div>
            ) : (
              <>
                <p className="text-2xl font-bold">{stat.value}</p>
                {stat.subtext && (
                  <p className="text-xs text-muted-foreground">{stat.subtext}</p>
                )}
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}