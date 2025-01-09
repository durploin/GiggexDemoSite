import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronDown, ChevronUp, MapPin, Calendar, DollarSign, Briefcase, Loader2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { useParams } from "wouter";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

type Applicant = {
  id: number;
  userId: number;
  jobId: number;
  status: string;
  startDate: string;
  job: {
    id: number;
    title: string;
    salary: string;
    duration: string;
    shiftType: string;
    postedAt: string;
    hospital: {
      id: number;
      name: string;
    };
  };
  user: {
    fullName: string;
    email: string;
    yearsOfExperience: number;
  };
};

function getStatusColor(status: string) {
  switch (status.toLowerCase()) {
    case 'pending':
      return 'bg-yellow-50 text-yellow-600';
    case 'accepted':
      return 'bg-green-50 text-green-600';
    case 'rejected':
      return 'bg-red-50 text-red-600';
    default:
      return 'bg-blue-50 text-blue-600';
  }
}

function ApplicantCard({ applicant }: { applicant: Applicant }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const statusColor = getStatusColor(applicant.status);

  return (
    <div 
      className="border rounded-lg hover:border-primary/50 transition-colors cursor-pointer"
      onClick={() => setIsExpanded(!isExpanded)}
    >
      <div className="px-4 py-3 flex items-center justify-between hover:bg-muted/5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium">{applicant.user.fullName}</h3>
            <span className="text-sm font-medium text-primary">
              {applicant.user.yearsOfExperience} years exp.
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{applicant.user.email}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge
            variant="secondary"
            className={`px-2.5 py-0.5 text-xs font-medium ${statusColor}`}
          >
            {applicant.status}
          </Badge>
          <span className="px-2.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600 flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            {new Date(applicant.startDate).toLocaleDateString()}
          </span>
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4">
          <div className="space-y-3 pt-2">
            <div className="grid gap-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Briefcase className="h-3.5 w-3.5" />
                <span>{applicant.job.title}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" />
                <span>SF General</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <DollarSign className="h-3.5 w-3.5" />
                <span>${parseInt(applicant.job.salary).toLocaleString()}/week</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                <span>{applicant.job.duration}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function JobApplicantsPage() {
  const params = useParams();
  const jobId = params.jobId ? parseInt(params.jobId) : undefined;

  const { data: applicants = [], isLoading } = useQuery<Applicant[]>({
    queryKey: [jobId ? `/api/jobs/${jobId}/applicants` : '/api/applications/all'],
  });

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
  const jobTitle = jobDetails?.title || 'All Job Listings';

  return (
    <div className="container mx-auto py-4">
      <Card>
        <CardHeader className="pb-1 pt-3">
          <CardTitle className="text-lg font-medium text-foreground">
            {jobId ? `Applicants for "${jobTitle}"` : 'All Applications'} - SF General
          </CardTitle>
          {jobDetails && (
            <p className="text-sm text-muted-foreground -mt-1">
              {jobDetails.shiftType.charAt(0).toUpperCase() + jobDetails.shiftType.slice(1)} • {' '}
              {jobDetails.duration} • {' '}
              ${parseInt(jobDetails.salary).toLocaleString()}/week • {' '}
              {new Date(jobDetails.postedAt).toLocaleDateString()}
            </p>
          )}
        </CardHeader>
        <CardContent className="p-4">
          {applicants.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground">
              {jobId ? 
                `No applicants yet for this position at SF General.` :
                `No applications found for any positions at SF General.`
              }
            </div>
          ) : (
            <div className="space-y-2">
              {applicants.map((applicant) => (
                <ApplicantCard key={applicant.id} applicant={applicant} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}