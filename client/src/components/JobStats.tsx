import { Card } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { ChartPie, Building2, DollarSign, MapPin, Loader2 } from "lucide-react";

interface Job {
  id: number;
  title: string;
  hospitalId: number;
  hospital: {
    id: number;
    name: string;
    location: {
      lat: number;
      lng: number;
    };
  };
  salary: number;
  duration: string;
  specialty: string;
}

export default function JobStats() {
  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ['/api/jobs/all'],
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

  // Count unique hospitals more accurately using hospitalId
  const uniqueHospitalsSet = new Set(jobs.map(job => job.hospitalId));
  const uniqueHospitals = uniqueHospitalsSet.size;

  // Calculate hourly rate from weekly salary (assuming 40-hour work week)
  const avgHourlyRate = jobs.length > 0 
    ? (jobs.reduce((acc, job) => acc + (Number(job.salary) || 0), 0) / jobs.length / 40)
      .toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "$0.00";

  // Count specialties and sort by frequency
  const specialtyCounts = jobs.reduce((acc: Record<string, number>, job) => {
    const specialty = job.specialty.trim(); // Trim whitespace for more accurate counting
    if (specialty) { // Only count non-empty specialties
      acc[specialty] = (acc[specialty] || 0) + 1;
    }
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
      title: "Active Hospitals",
      value: uniqueHospitals,
      Icon: Building2,
      iconColor: "text-green-600",
      bgColor: "bg-green-100"
    },
    {
      title: "Avg Hourly Rate",
      value: avgHourlyRate,
      subtext: "per hour",
      Icon: DollarSign,
      iconColor: "text-yellow-600",
      bgColor: "bg-yellow-100"
    },
    {
      title: "Medical Specialties",
      value: topSpecialties,
      Icon: MapPin,
      iconColor: "text-purple-600",
      bgColor: "bg-purple-100"
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-4">
      {stats.map((stat) => (
        <Card key={stat.title} className="p-4 flex items-center space-x-4">
          <div className={`p-3 rounded-full ${stat.bgColor}`}>
            <stat.Icon className={`h-5 w-5 ${stat.iconColor}`} />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
            {Array.isArray(stat.value) ? (
              <div className="space-y-1">
                {stat.value.map((item, i) => (
                  <p key={i} className="text-sm font-medium">{item}</p>
                ))}
              </div>
            ) : (
              <>
                <p className="text-xl font-bold">{stat.value}</p>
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