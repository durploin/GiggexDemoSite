import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  Clock,
  DollarSign,
  Briefcase,
  Stethoscope
} from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";

type Job = {
  id: number;
  title: string;
  specialty: string;
  shiftType: string;
  salary: string;
  duration: string;
  status: string;
  hospital: {
    name: string;
    location: {
      lat: number;
      lng: number;
    };
  };
};

export function JobListings() {
  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ['/api/jobs'],
  });

  const columns = [
    {
      header: "Title",
      accessorKey: "title",
      cell: (row: any) => (
        <div className="flex items-center gap-1">
          <Briefcase className="h-4 w-4 text-muted-foreground" />
          <span>{row.getValue("title")}</span>
        </div>
      ),
    },
    {
      header: "Hospital",
      accessorKey: "hospital.name",
      cell: (row: any) => (
        <div className="flex items-center gap-1">
          <span>{row.getValue("hospital.name")}</span>
        </div>
      ),
    },
    {
      header: "Specialty",
      accessorKey: "specialty",
      cell: (row: any) => (
        <div className="flex items-center gap-1">
          <Stethoscope className="h-4 w-4 text-muted-foreground" />
          <Badge variant="outline">{row.getValue("specialty")}</Badge>
        </div>
      ),
    },
    {
      header: "Shift Type",
      accessorKey: "shiftType",
      cell: (row: any) => (
        <div className="flex items-center gap-1">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <Badge variant="secondary">
            {row.getValue("shiftType")}
          </Badge>
        </div>
      ),
    },
    {
      header: "Salary",
      accessorKey: "salary",
      cell: (row: any) => (
        <div className="flex items-center gap-1">
          <DollarSign className="h-4 w-4 text-muted-foreground" />
          <span>${Number(row.getValue("salary")).toLocaleString()}</span>
        </div>
      ),
    },
    {
      header: "Duration",
      accessorKey: "duration",
      cell: (row: any) => (
        <div className="flex items-center gap-1">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span>{row.getValue("duration")}</span>
        </div>
      ),
    }
  ];

  if (isLoading) {
    return <div className="p-8">Loading jobs...</div>;
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-6">Available Jobs</h1>
      <div className="rounded-md border">
        <DataTable
          columns={columns}
          data={jobs}
        />
      </div>
    </div>
  );
}

export default JobListings;