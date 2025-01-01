import { useQuery } from "@tanstack/react-query";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChevronUp,
  ChevronDown,
  Building2,
  Calendar,
  Clock,
  Briefcase,
  GraduationCap,
  Loader2
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useParams } from "wouter";
import { Separator } from "@/components/ui/separator";

type SortField = 'fullName' | 'email' | 'experience' | 'appliedAt' | 'status';
type SortDirection = 'asc' | 'desc';

type Applicant = {
  id: number;
  userId: number;
  jobId: number;
  status: string;
  appliedAt: string;
  user: {
    fullName: string;
    email: string;
    yearsOfExperience: number;
  };
  job?: {
    title: string;
  };
};

type Job = {
  id: number;
  title: string;
  description: string;
  salary: string;
  duration: string;
  specialty: string;
  requirements: string;
  shiftType: string;
  hospital: {
    name: string;
  };
};

export default function ApplicationsPage() {
  const [sortField, setSortField] = useState<SortField>('appliedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const params = useParams();
  const jobId = params.jobId ? parseInt(params.jobId) : undefined;

  // Fetch job details if we're viewing a specific job's applicants
  const { data: jobDetails, isLoading: isLoadingJobDetails } = useQuery<Job>({
    queryKey: ['/api/jobs', jobId],
    queryFn: async () => {
      if (!jobId) return null;
      const response = await fetch(`/api/jobs/${jobId}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch job details: ${response.status}`);
      }
      return response.json();
    },
    enabled: !!jobId,
  });

  const { data: applicants = [], isLoading: isLoadingApplicants } = useQuery<Applicant[]>({
    queryKey: [jobId ? `/api/jobs/${jobId}/applicants` : '/api/applications/all'],
    enabled: true,
  });

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedApplicants = [...applicants].sort((a, b) => {
    const direction = sortDirection === 'asc' ? 1 : -1;

    switch (sortField) {
      case 'fullName':
        return a.user.fullName.localeCompare(b.user.fullName) * direction;
      case 'email':
        return a.user.email.localeCompare(b.user.email) * direction;
      case 'experience':
        return (a.user.yearsOfExperience - b.user.yearsOfExperience) * direction;
      case 'appliedAt':
        return (new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime()) * direction;
      case 'status':
        return a.status.localeCompare(b.status) * direction;
      default:
        return 0;
    }
  });

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ChevronUp className="h-4 w-4 text-muted-foreground/50" />;
    return sortDirection === 'asc' ? 
      <ChevronUp className="h-4 w-4" /> : 
      <ChevronDown className="h-4 w-4" />;
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'applied':
        return 'bg-blue-100 text-blue-800';
      case 'reviewing':
        return 'bg-yellow-100 text-yellow-800';
      case 'interviewed':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'withdrawn':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoadingApplicants || (jobId && isLoadingJobDetails)) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardContent className="py-6">
            <div className="flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6">
      <Card>
        <CardHeader className="py-4">
          <CardTitle className="text-xl">
            {jobId && jobDetails ? `${jobDetails.title} Applicants` : 'All Applications'}
          </CardTitle>
        </CardHeader>
        {jobId && jobDetails && (
          <CardContent className="border-b pb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  <span className="text-sm font-medium">{jobDetails.hospital?.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary" />
                  <span className="text-sm">Contract Duration: {jobDetails.duration}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-primary" />
                  <span className="text-sm">Work Pattern: {jobDetails.shiftType?.replace('_', ' ')}</span>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-primary" />
                  <span className="text-sm">Specialty Area: {jobDetails.specialty}</span>
                </div>
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-5 w-5 text-primary" />
                  <span className="text-sm">Required Qualifications: {jobDetails.requirements}</span>
                </div>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t">
              <h3 className="text-sm font-medium mb-2">Job Description</h3>
              <p className="text-sm text-muted-foreground">
                {jobDetails.description}
              </p>
            </div>
          </CardContent>
        )}
        <CardContent>
          {applicants.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No applicants yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead 
                    className="cursor-pointer"
                    onClick={() => handleSort('fullName')}
                  >
                    <div className="flex items-center gap-2">
                      Full Name
                      <SortIcon field="fullName" />
                    </div>
                  </TableHead>
                  {!jobId && <TableHead>Job Title</TableHead>}
                  <TableHead 
                    className="cursor-pointer"
                    onClick={() => handleSort('email')}
                  >
                    <div className="flex items-center gap-2">
                      Email
                      <SortIcon field="email" />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer"
                    onClick={() => handleSort('experience')}
                  >
                    <div className="flex items-center gap-2">
                      Experience
                      <SortIcon field="experience" />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer"
                    onClick={() => handleSort('appliedAt')}
                  >
                    <div className="flex items-center gap-2">
                      Applied Date
                      <SortIcon field="appliedAt" />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer"
                    onClick={() => handleSort('status')}
                  >
                    <div className="flex items-center gap-2">
                      Status
                      <SortIcon field="status" />
                    </div>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedApplicants.map((applicant) => (
                  <TableRow key={applicant.id}>
                    <TableCell className="font-medium">{applicant.user.fullName}</TableCell>
                    {!jobId && <TableCell>{applicant.job?.title}</TableCell>}
                    <TableCell>{applicant.user.email}</TableCell>
                    <TableCell>{applicant.user.yearsOfExperience} years</TableCell>
                    <TableCell>{new Date(applicant.appliedAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Badge 
                        variant="secondary"
                        className={`${getStatusColor(applicant.status)} capitalize`}
                      >
                        {applicant.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}