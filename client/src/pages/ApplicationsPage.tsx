import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";

type Application = {
  id: number;
  jobId: number;
  status: string;
  job: {
    title: string;
    hospital: {
      name: string;
    };
    specialty: string;
  };
  appliedAt: string;
};

export default function ApplicationsPage() {
  const { data: applications = [], isLoading, error } = useQuery<Application[]>({
    queryKey: ['/api/applications/current'],
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/10 text-destructive">
        Error loading applications. Please try again later.
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
        You haven't applied to any jobs yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {applications.map((application) => (
        <Card key={application.id}>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-medium">{application.job.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {application.job.hospital.name}
                </p>
              </div>
              <Badge variant="secondary" className="text-xs">
                {application.job.specialty}
              </Badge>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <Badge 
                variant="secondary" 
                className="bg-blue-50 text-blue-600 capitalize"
              >
                {application.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Applied on {new Date(application.appliedAt).toLocaleDateString()}
              </span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}