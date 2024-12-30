import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  ArrowLeft,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";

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
};

export default function JobApplicantsPage() {
  const params = useParams<{ jobId: string }>();
  const [, setLocation] = useLocation();
  const [sortField, setSortField] = useState<SortField>('appliedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const { data: applicants, isLoading } = useQuery<Applicant[]>({
    queryKey: [`/api/jobs/${params.jobId}/applicants`],
  });

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedApplicants = applicants ? [...applicants].sort((a, b) => {
    const direction = sortDirection === 'asc' ? 1 : -1;
    
    switch (sortField) {
      case 'fullName':
        return a.user.fullName.localeCompare(b.user.fullName) * direction;
      case 'email':
        return a.user.email.localeCompare(b.user.email) * direction;
      case 'experience':
        return (a.user.yearsOfExperience - b.user.yearsOfExperience) * direction;
      case 'appliedAt':
        return new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime() * direction;
      case 'status':
        return a.status.localeCompare(b.status) * direction;
      default:
        return 0;
    }
  }) : [];

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ChevronUp className="h-4 w-4 text-muted-foreground/50" />;
    return sortDirection === 'asc' ? 
      <ChevronUp className="h-4 w-4" /> : 
      <ChevronDown className="h-4 w-4" />;
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="container mx-auto py-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setLocation('/hospital/jobs/manage')}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <CardTitle className="text-lg font-medium">Job Applicants</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="h-10">
                <TableHead 
                  className="cursor-pointer"
                  onClick={() => handleSort('fullName')}
                >
                  <div className="flex items-center gap-2">
                    Full Name
                    <SortIcon field="fullName" />
                  </div>
                </TableHead>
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
                    Years of Experience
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
                <TableRow key={applicant.id} className="h-12">
                  <TableCell className="py-2">{applicant.user.fullName}</TableCell>
                  <TableCell className="py-2">{applicant.user.email}</TableCell>
                  <TableCell className="py-2">{applicant.user.yearsOfExperience} years</TableCell>
                  <TableCell className="py-2">
                    {new Date(applicant.appliedAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="py-2">{applicant.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
