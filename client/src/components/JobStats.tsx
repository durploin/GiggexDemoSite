import { Card } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { ChartPie, Building2, DollarSign, Moon } from "lucide-react";

interface Hospital {
  id: number;
  name: string;
  location: {
    lat: number;
    lng: number;
  };
}

interface Job {
  id: number;
  title: string;
  hospitalId: number;
  hospital: Hospital;
  salary: number;
  duration: string;
  specialty: string;
  shiftType: {
    name: string;
    code: string;
  };
  applications?: Array<{ status: string }>;
}

export default function JobStats() {
  // Use the same endpoint as JobList
  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ['/api/jobs'],
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[400px]">
        <div className="animate-pulse space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <Card key={i} className="p-4">
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                <div className="h-8 bg-gray-200 rounded"></div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Calculate statistics
  const totalJobs = jobs.length;

  // Count specialties
  const specialtyCounts = jobs.reduce((acc: Record<string, number>, job) => {
    const specialty = job.specialty?.toLowerCase().trim();
    if (specialty) {
      acc[specialty] = (acc[specialty] || 0) + 1;
    }
    return acc;
  }, {});

  // Get top specialties with percentages
  const topSpecialties = Object.entries(specialtyCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([specialty, count]) => ({
      specialty: specialty.charAt(0).toUpperCase() + specialty.slice(1),
      percentage: Math.round((count / totalJobs) * 100)
    }));

  // Calculate average weekly salary
  const validSalaries = jobs
    .map(job => Number(job.salary))
    .filter(salary => !isNaN(salary) && isFinite(salary) && salary > 0);

  const avgWeeklySalary = validSalaries.length > 0
    ? Math.round(validSalaries.reduce((acc, salary) => acc + salary, 0) / validSalaries.length)
    : 0;

  // Count shift types
  const shiftTypeCounts = jobs.reduce((acc: Record<string, number>, job) => {
    const shiftType = job.shiftType?.code?.toLowerCase().trim();
    if (shiftType) {
      acc[shiftType] = (acc[shiftType] || 0) + 1;
    }
    return acc;
  }, {});

  // Get top shift types with percentages
  const topShiftTypes = Object.entries(shiftTypeCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([type, count]) => ({
      type: type.charAt(0).toUpperCase() + type.slice(1),
      percentage: Math.round((count / totalJobs) * 100)
    }));

  const stats = [
    {
      title: "Available Positions",
      value: totalJobs.toString(),
      Icon: ChartPie,
      iconColor: "text-blue-600",
      bgColor: "bg-blue-100"
    },
    {
      title: "Top Specialties",
      value: topSpecialties.map(({ specialty, percentage }) => 
        `${specialty}: ${percentage}%`
      ),
      Icon: Building2,
      iconColor: "text-green-600",
      bgColor: "bg-green-100"
    },
    {
      title: "Average Weekly Pay",
      value: avgWeeklySalary.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }),
      Icon: DollarSign,
      iconColor: "text-yellow-600",
      bgColor: "bg-yellow-100"
    },
    {
      title: "Shift Distribution",
      value: topShiftTypes.map(({ type, percentage }) => 
        `${type}: ${percentage}%`
      ),
      Icon: Moon,
      iconColor: "text-purple-600",
      bgColor: "bg-purple-100"
    }
  ];

  return (
    <div className="grid grid-cols-2 gap-4">
      {stats.map((stat) => (
        <Card key={stat.title} className="p-4 flex items-start space-x-4">
          <div className={`p-3 rounded-full ${stat.bgColor}`}>
            <stat.Icon className={`h-5 w-5 ${stat.iconColor}`} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
            {Array.isArray(stat.value) ? (
              <div className="space-y-1 mt-1">
                {stat.value.map((item, i) => (
                  <p key={i} className="text-sm font-medium">{item}</p>
                ))}
              </div>
            ) : (
              <p className="text-xl font-bold mt-1">{stat.value}</p>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}