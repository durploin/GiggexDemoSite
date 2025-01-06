import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  Clock,
  DollarSign,
  Briefcase,
  Stethoscope,
  Building,
  MapPin
} from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";

type Job = {
  id: number;
  title: string;
  specialty: string;
  shiftType?: string;
  salary: string;
  duration: string;
  status: string;
  description?: string;
  requirements?: string;
  postedAt: string;
  hospital?: {
    id: number;
    name: string;
    location?: {
      lat: number;
      lng: number;
    };
  };
};

export function JobListings() {
  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ['/api/jobs'],
  });

  console.log('Jobs data:', jobs);

  const columns = [
    {
      header: "Title",
      accessorKey: "title",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{row.getValue("title")}</span>
            </div>
            {row.original.description && (
              <div className="text-sm text-muted-foreground">{row.original.description}</div>
            )}
          </div>
        );
      },
    },
    {
      header: "Hospital",
      accessorKey: "hospital.name",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Building className="h-4 w-4 text-muted-foreground" />
              <span>{row.original.hospital?.name || 'Unknown Hospital'}</span>
            </div>
            {row.original.hospital?.location && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-3 w-3" />
                <span>
                  {row.original.hospital.location.lat.toFixed(2)}, {row.original.hospital.location.lng.toFixed(2)}
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      header: "Specialty",
      accessorKey: "specialty",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex items-center gap-1">
            <Stethoscope className="h-4 w-4 text-muted-foreground" />
            <Badge variant="outline">{row.getValue("specialty")}</Badge>
          </div>
        );
      },
    },
    {
      header: "Shift",
      accessorKey: "shiftType",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex items-center gap-1">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <Badge variant="secondary">
              {row.getValue("shiftType") || "Not specified"}
            </Badge>
          </div>
        );
      },
    },
    {
      header: "Salary",
      accessorKey: "salary",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex items-center gap-1">
            <DollarSign className="h-4 w-4 text-muted-foreground" />
            <span>${Number(row.getValue("salary")).toLocaleString()}</span>
          </div>
        );
      },
    },
    {
      header: "Duration",
      accessorKey: "duration",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex items-center gap-1">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span>{row.getValue("duration")}</span>
          </div>
        );
      },
    }
  ];

  if (isLoading) {
    return (
      <div className="container mx-auto p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 bg-muted rounded"></div>
          <div className="h-96 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-6">Available Jobs ({jobs.length})</h1>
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