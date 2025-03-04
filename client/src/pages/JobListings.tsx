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
  MapPin,
  Loader2
} from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardContent } from "@/components/ui/card";

interface JobApplication {
  id: number;
  status: string;
  user?: {
    id: number;
    fullName: string;
    email: string;
  };
}

interface Hospital {
  id: number;
  name: string;
  location?: {
    lat: number;
    lng: number;
  };
}

interface Job {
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
  applications: JobApplication[];
  hospital?: Hospital;
}

interface UserProfile {
  defaultLocationName?: string;
  defaultRadius?: number;
}

export function JobListings() {
  // Get profile data which includes default location
  const { data: profile } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile'],
  });

  // Get jobs based on location from profile
  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ['/api/jobs', { 
      location: profile?.defaultLocationName,
      radius: profile?.defaultRadius || 50
    }],
    enabled: !!profile
  });

  // Filter jobs to only those with active applications
  const jobsWithApplications = jobs.filter(job => {
    const activeApps = job.applications?.filter(app => app.status !== 'withdrawn') || [];
    return activeApps.length > 0;
  });

  const activeApplicationsCount = jobsWithApplications.reduce((count, job) => {
    const activeApps = job.applications?.filter(app => app.status !== 'withdrawn') || [];
    return count + activeApps.length;
  }, 0);

  if (isLoading) {
    return (
      <div className="container mx-auto p-8">
        <Card>
          <CardContent className="p-8">
            <div className="flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-8">
      <Card>
        <CardHeader className="px-6">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold">All Applications ({activeApplicationsCount})</h1>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {activeApplicationsCount === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              No active applications found for any job listings.
            </div>
          ) : (
            <div className="rounded-md border">
              <DataTable
                columns={[
                  {
                    header: "Title",
                    accessorKey: "title",
                    cell: ({ row }) => {
                      const job = row.original as Job;
                      return (
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <Briefcase className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{job.title}</span>
                          </div>
                          {job.description && (
                            <div className="text-sm text-muted-foreground">{job.description}</div>
                          )}
                        </div>
                      );
                    },
                  },
                  {
                    header: "Applications",
                    accessorFn: (job: Job) => job.applications?.filter(app => app.status !== 'withdrawn').length || 0,
                    cell: ({ row }) => {
                      const job = row.original as Job;
                      const activeApps = job.applications?.filter(app => app.status !== 'withdrawn') || [];
                      return (
                        <div className="space-y-2">
                          <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                            {activeApps.length} {activeApps.length === 1 ? 'Application' : 'Applications'}
                          </Badge>
                          <div className="space-y-1">
                            {activeApps.length > 0 ? (
                              activeApps.map(app => (
                                <div key={app.id} className="text-sm">
                                  <span className="font-medium">{app.user?.fullName}</span>
                                  <span className="text-muted-foreground"> - {app.status}</span>
                                </div>
                              ))
                            ) : (
                              <div className="text-sm text-muted-foreground">
                                No applicants yet
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    },
                  }
                ]}
                data={jobsWithApplications}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default JobListings;