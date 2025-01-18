import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import JobCard from "@/components/JobCard";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Application, Job, ApplicationStatus } from "@/lib/types";

interface Application {
  application: {
    id: number;
    appliedAt: string;
    updatedAt: string;
  };
  userApplication: {
    id: number;
    status: ApplicationStatus;
    coverLetter: string | null;
  };
  job: Job;
  hospital: {
    id: number;
    name: string;
    location: {
      lat: number;
      lng: number;
    } | null;
    specialties: string[];
  };
  specialty: {
    id: number;
    name: string;
  } | null;
}

export default function ApplicationsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandAll, setExpandAll] = useState(false);
  const [applicationToWithdraw, setApplicationToWithdraw] = useState<number | null>(null);

  const { data: applications = [], isLoading, error } = useQuery<Application[]>({
    queryKey: ['/api/applications/current'],
    retry: false,
  });

  const withdrawMutation = useMutation({
    mutationFn: async (applicationId: number) => {
      const res = await fetch(`/api/applications/${applicationId}/withdraw`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/applications/current'] });
      toast({
        title: "Application Withdrawn",
        description: "Your application has been withdrawn successfully.",
      });
      setApplicationToWithdraw(null);

      // Also invalidate job listings to show the withdrawn job again
      queryClient.invalidateQueries({ queryKey: ['/api/jobs'] });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: "Withdrawal Failed",
        description: error instanceof Error ? error.message : "Failed to withdraw application",
      });
    },
  });

  const handleWithdraw = async (applicationId: number) => {
    try {
      await withdrawMutation.mutateAsync(applicationId);
    } catch (error) {
      console.error('Failed to withdraw:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-4">
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin text-border" />
        </div>
      </div>
    );
  }

  if (error || !applications) {
    return (
      <div className="container mx-auto py-4">
        <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/10 text-destructive">
          Error loading applications. Please try again later.
        </div>
      </div>
    );
  }

  // Only show non-withdrawn applications
  const activeApplications = applications.filter(app => app.userApplication.status !== 'withdrawn');

  const noApplicationsMessage = (
    <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
      No active applications found. Return to job search to find and apply for jobs.
    </div>
  );

  const formatJobForCard = (application: Application): Job => {
    return {
      id: application.job.id,
      title: application.job.title,
      hospitalId: application.job.hospitalId,
      description: application.job.description,
      salary: typeof application.job.salary === 'string'
        ? parseInt(application.job.salary)
        : application.job.salary,
      duration: application.job.duration,
      specialty: application.job.specialty,
      requirements: application.job.requirements,
      shiftType: application.job.shiftType,
      status: application.job.status,
      postedAt: application.job.postedAt,
      hospital: application.hospital ? {
        id: application.hospital.id,
        name: application.hospital.name,
        location: application.hospital.location,
        specialties: application.hospital.specialties || []
      } : null
    };
  };

  return (
    <div className="container mx-auto py-4">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">My Applications ({activeApplications.length})</h1>
        <Button
          variant="secondary"
          onClick={() => setExpandAll(!expandAll)}
        >
          {expandAll ? "Collapse All" : "Expand All"}
        </Button>
      </div>

      {activeApplications.length === 0 ? noApplicationsMessage : (
        <div className="space-y-4">
          {activeApplications.map((application) => (
            <JobCard
              key={`${application.application.id}-${application.job?.id}`}
              job={formatJobForCard(application)}
              expandAll={expandAll}
              onApply={() => {}}
              onWithdraw={() => setApplicationToWithdraw(application.application.id)}
              isApplying={withdrawMutation.isPending}
              hasApplied={true}
              applicationStatus={application.userApplication.status as ApplicationStatus}
              showWithdrawButton={true}
            />
          ))}
        </div>
      )}

      <AlertDialog
        open={applicationToWithdraw !== null}
        onOpenChange={(open) => !open && setApplicationToWithdraw(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw Application</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to withdraw this application? This action can't be undone.
              The job will return to your search results if it's still available.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => applicationToWithdraw && handleWithdraw(applicationToWithdraw)}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Withdraw Application
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}