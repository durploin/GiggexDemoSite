import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";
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
  };
  user: {
    fullName: string;
    email: string;
    yearsOfExperience: number;
  };
};

function ApplicantCard({ applicant }: { applicant: Applicant }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="w-full bg-white border rounded-lg mb-2 overflow-hidden hover:border-blue-200 transition-colors"
    >
      <CollapsibleTrigger className="w-full">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-start">
              <span className="font-medium">{applicant.user.fullName}</span>
              <span className="text-sm text-muted-foreground">{applicant.user.email}</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Badge
              variant="secondary"
              className="bg-blue-100 text-blue-800 capitalize py-0.5"
            >
              {applicant.status}
            </Badge>
            {isOpen ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-4 pb-4 border-t pt-2">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Experience</p>
              <p>{applicant.user.yearsOfExperience} years</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Start Date</p>
              <p>{new Date(applicant.startDate).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Job Title</p>
              <p>{applicant.job.title}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Shift Type</p>
              <p className="capitalize">{applicant.job.shiftType.replace('_', ' ')}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Duration</p>
              <p>{applicant.job.duration}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Posted</p>
              <p>{new Date(applicant.job.postedAt).toLocaleDateString()}</p>
            </div>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function ApplicationsPage() {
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
  const jobTitle = jobDetails?.title || 'Unknown Job';

  const formatShiftType = (type?: string) => {
    if (!type) return '';
    return type.charAt(0).toUpperCase() + type.slice(1).replace('_', ' ');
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
          {applicants.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground">
              No applicants yet.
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