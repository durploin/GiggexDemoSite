import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronDown, ChevronUp, MapPin, Calendar, DollarSign } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { useParams } from "wouter";
import { 
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { formatDistanceToNow } from "date-fns";

type Applicant = {
  id: number;
  userId: number;
  jobId: number;
  status: string;
  startDate: string;
  appliedAt: string;
  notes: string;
  job: {
    id: number;
    title: string;
    salary: number;
    duration: string;
    shiftType: string;
    postedAt: string;
  };
  user: {
    fullName: string;
    email: string;
    yearsOfExperience: number;
    phone?: string;
    location?: string;
  };
};

function ApplicantCard({ applicant }: { applicant: Applicant }) {
  const [isExpanded, setIsExpanded] = useState(false);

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
            <Badge variant="outline" className="ml-2">
              Applied {formatDistanceToNow(new Date(applicant.appliedAt))} ago
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{applicant.user.email}</p>
          {applicant.user.phone && (
            <p className="text-xs text-muted-foreground">{applicant.user.phone}</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge
            variant="secondary"
            className={`px-2.5 py-0.5 text-xs font-medium ${
              applicant.status === 'applied' ? 'bg-blue-50 text-blue-600' :
              applicant.status === 'reviewing' ? 'bg-yellow-50 text-yellow-600' :
              applicant.status === 'interviewed' ? 'bg-purple-50 text-purple-600' :
              applicant.status === 'accepted' ? 'bg-green-50 text-green-600' :
              'bg-gray-50 text-gray-600'
            }`}
          >
            {applicant.status.charAt(0).toUpperCase() + applicant.status.slice(1)}
          </Badge>
          {applicant.startDate && (
            <span className="px-2.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
              Available from {new Date(applicant.startDate).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4">
          <div className="space-y-3 pt-2">
            <div className="grid gap-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" />
                <span>{applicant.job.title}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <DollarSign className="h-3.5 w-3.5" />
                <span>${applicant.job.salary.toLocaleString()}/week</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                <span>{applicant.job.duration}</span>
              </div>
            </div>
            {applicant.notes && (
              <div className="mt-2">
                <h4 className="text-sm font-medium mb-1">Notes:</h4>
                <p className="text-xs text-muted-foreground">{applicant.notes}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ApplicationsPage() {
  const params = useParams();
  const jobId = params.jobId ? parseInt(params.jobId) : undefined;
  const [activeTab, setActiveTab] = useState('all');

  const { data: applicants = [], isLoading } = useQuery<Applicant[]>({
    queryKey: [jobId ? `/api/jobs/${jobId}/applicants` : '/api/applications/all'],
  });

  if (isLoading) {
    return (
      <div className="container mx-auto py-4">
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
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

  // Filter applicants based on status
  const applied = applicants.filter(app => app.status === 'applied');
  const reviewing = applicants.filter(app => app.status === 'reviewing');
  const interviewed = applicants.filter(app => app.status === 'interviewed');
  const accepted = applicants.filter(app => app.status === 'accepted');

  return (
    <div className="container mx-auto py-4">
      <Card>
        <CardHeader className="pb-1 pt-3">
          <CardTitle className="text-lg font-medium text-foreground">
            {jobId ? `Applicants for "${jobTitle}"` : 'All Applications'}
          </CardTitle>
          {jobDetails && jobDetails.shiftType && (
            <p className="text-sm text-muted-foreground -mt-1">
              {formatShiftType(jobDetails.shiftType)} • {' '}
              {jobDetails.duration} • {' '}
              ${jobDetails.salary.toLocaleString()}/week • {' '}
              Posted {formatDistanceToNow(new Date(jobDetails.postedAt))} ago
            </p>
          )}
        </CardHeader>
        <CardContent className="p-4">
          <Tabs defaultValue="all" value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="all">
                All ({applicants.length})
              </TabsTrigger>
              <TabsTrigger value="applied">
                Applied ({applied.length})
              </TabsTrigger>
              <TabsTrigger value="reviewing">
                Reviewing ({reviewing.length})
              </TabsTrigger>
              <TabsTrigger value="interviewed">
                Interviewed ({interviewed.length})
              </TabsTrigger>
              <TabsTrigger value="accepted">
                Accepted ({accepted.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="space-y-2 mt-4">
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
            </TabsContent>

            <TabsContent value="applied" className="space-y-2 mt-4">
              {applied.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  No new applications.
                </div>
              ) : (
                <div className="space-y-2">
                  {applied.map((applicant) => (
                    <ApplicantCard key={applicant.id} applicant={applicant} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="reviewing" className="space-y-2 mt-4">
              {reviewing.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  No applications under review.
                </div>
              ) : (
                <div className="space-y-2">
                  {reviewing.map((applicant) => (
                    <ApplicantCard key={applicant.id} applicant={applicant} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="interviewed" className="space-y-2 mt-4">
              {interviewed.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  No interviewed applicants.
                </div>
              ) : (
                <div className="space-y-2">
                  {interviewed.map((applicant) => (
                    <ApplicantCard key={applicant.id} applicant={applicant} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="accepted" className="space-y-2 mt-4">
              {accepted.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground">
                  No accepted applicants.
                </div>
              ) : (
                <div className="space-y-2">
                  {accepted.map((applicant) => (
                    <ApplicantCard key={applicant.id} applicant={applicant} />
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}