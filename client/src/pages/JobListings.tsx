import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { 
  Calendar, 
  Clock, 
  DollarSign, 
  FileEdit, 
  UserPlus, 
  Briefcase,
  Stethoscope
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type Job = {
  id: number;
  title: string;
  specialty: string;
  shiftType: string;
  salary: string;
  duration: string;
  status: string;
  applications: any[];
};

export function JobListings() {
  const [location, setLocation] = useLocation();

  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ['/api/jobs'],
  });

  const columns = [
    {
      header: "Actions",
      cell: (row: any) => (
        <div className="flex items-center gap-1">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setLocation(`/jobs/${row.original.id}/edit`)}
                >
                  <FileEdit className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Edit Job</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setLocation(`/jobs/${row.original.id}/applicants`)}
                >
                  <UserPlus className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>View Applicants</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      ),
    },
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
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: (row: any) => (
        <Badge variant={row.getValue("status") === "open" ? "default" : "secondary"}>
          {row.getValue("status")}
        </Badge>
      ),
    },
    {
      header: "Applicants",
      accessorKey: "applications",
      cell: (row: any) => (
        <span className="text-muted-foreground">
          {row.getValue("applications")?.length || 0}
        </span>
      ),
    }
  ];

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="container mx-auto">
      <div className="flex justify-end mb-1">
        <Link href="/jobs/new">
          <Button>Create New Job</Button>
        </Link>
      </div>
      <DataTable columns={columns} data={jobs} />
    </div>
  );
}