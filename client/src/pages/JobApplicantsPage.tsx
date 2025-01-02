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
      className="w-full bg-white rounded-lg mb-3 overflow-hidden transition-all duration-200 hover:shadow-md border border-blue-100 hover:border-blue-200"
    >
      <CollapsibleTrigger className="w-full text-left">
        <div className="flex items-center justify-between p-4 bg-white hover:bg-blue-50/50 transition-colors">
          <div className="flex items-center gap-4">
            <div className="flex flex-col">
              <span className="font-medium text-gray-900">{applicant.user.fullName}</span>
              <span className="text-sm text-gray-500">{applicant.user.email}</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Badge
              variant="secondary"
              className="bg-blue-50 text-blue-700 capitalize py-0.5 px-2.5 text-xs font-medium"
            >
              {applicant.status}
            </Badge>
            {isOpen ? (
              <ChevronUp className="h-4 w-4 text-blue-500" />
            ) : (
              <ChevronDown className="h-4 w-4 text-blue-500" />
            )}
          </div>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-4 pb-4 pt-2 border-t border-blue-100 bg-blue-50/30">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-gray-500">Experience</p>
              <p className="text-gray-900">{applicant.user.yearsOfExperience} years</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Start Date</p>
              <p className="text-gray-900">{new Date(applicant.startDate).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Job Title</p>
              <p className="text-gray-900">{applicant.job.title}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Shift Type</p>
              <p className="text-gray-900 capitalize">{applicant.job.shiftType.replace('_', ' ')}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Duration</p>
              <p className="text-gray-900">{applicant.job.duration}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Posted</p>
              <p className="text-gray-900">{new Date(applicant.job.postedAt).toLocaleDateString()}</p>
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