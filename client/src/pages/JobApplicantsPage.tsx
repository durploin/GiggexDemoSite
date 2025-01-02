import { useQuery } from "@tanstack/react-query";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronUp, ChevronDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useParams } from "wouter";

type SortField = 'fullName' | 'email' | 'experience' | 'appliedAt' | 'status';
type SortDirection = 'asc' | 'desc';

type Applicant = {
  id: number;
  userId: number;
  jobId: number;
  status: string;
  appliedAt: string;
  job: {
    id: number;
    title: string;
    salary: string;
    duration: string;
    shiftType: string;
    postedAt: string;
  };
  user: {
    fullName: string;
    email: string;
    yearsOfExperience: number;
  };
};

export default function ApplicationsPage() {
  const [sortField, setSortField] = useState<SortField>('appliedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const params = useParams();
  const jobId = params.jobId ? parseInt(params.jobId) : undefined;

  const { data: applicants = [], isLoading } = useQuery<Applicant[]>({
    queryKey: [jobId ? `/api/jobs/${jobId}/applicants` : '/api/applications/all'],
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

  if (isLoading) {
    return (
      <div className="container mx-auto py-4">
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Get job details from the first applicant's job info
  const jobDetails = applicants[0]?.job;
  const jobTitle = jobDetails?.title || 'Unknown Job';

  const formatShiftType = (type?: string) => {
    if (!type) return '';
    return type.charAt(0).toUpperCase() + type.slice(1);
  };

  return (
    <div className="container mx-auto py-4">
      <Card>
        <CardHeader className="pb-1 pt-3 space-y-0.5">
          <CardTitle className="text-lg font-medium">
            {jobId ? `Applicants for "${jobTitle}"` : 'All Applications'}
          </CardTitle>
          {jobDetails && jobDetails.shiftType && (
            <p className="text-sm text-muted-foreground -mt-0.5">
              {formatShiftType(jobDetails.shiftType)} • {' '}
              {jobDetails.duration} • {' '}
              ${parseInt(jobDetails.salary).toLocaleString()}/week • {' '}
              {new Date(jobDetails.postedAt).toLocaleDateString()}
            </p>
          )}
        </CardHeader>
        <CardContent className="p-3">
          {sortedApplicants.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground">
              No applicants yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead
                    className="h-8 cursor-pointer"
                    onClick={() => handleSort('fullName')}
                  >
                    <div className="flex items-center gap-2">
                      Full Name
                      <SortIcon field="fullName" />
                    </div>
                  </TableHead>
                  <TableHead
                    className="h-8 cursor-pointer"
                    onClick={() => handleSort('email')}
                  >
                    <div className="flex items-center gap-2">
                      Email
                      <SortIcon field="email" />
                    </div>
                  </TableHead>
                  <TableHead
                    className="h-8 cursor-pointer"
                    onClick={() => handleSort('experience')}
                  >
                    <div className="flex items-center gap-2">
                      Experience
                      <SortIcon field="experience" />
                    </div>
                  </TableHead>
                  <TableHead
                    className="h-8 cursor-pointer"
                    onClick={() => handleSort('appliedAt')}
                  >
                    <div className="flex items-center gap-2">
                      Applied Date
                      <SortIcon field="appliedAt" />
                    </div>
                  </TableHead>
                  <TableHead
                    className="h-8 cursor-pointer"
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
                  <TableRow key={applicant.id} className="h-10">
                    <TableCell className="py-1">{applicant.user.fullName}</TableCell>
                    <TableCell className="py-1">{applicant.user.email}</TableCell>
                    <TableCell className="py-1">{applicant.user.yearsOfExperience} years</TableCell>
                    <TableCell className="py-1">{new Date(applicant.appliedAt).toLocaleDateString()}</TableCell>
                    <TableCell className="py-1">
                      <Badge
                        variant="secondary"
                        className="bg-blue-100 text-blue-800 capitalize py-0.5"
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