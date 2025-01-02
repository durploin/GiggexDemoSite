import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import JobCard from "@/components/JobCard";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

type Application = {
  id: number;
  jobId: number;
  status: string;
  job: {
    id: number;
    title: string;
    hospital: {
      name: string;
    };
    specialty: string;
    salary: string;
    duration: string;
    shiftType: string;
    description: string;
    requirements: string;
  };
  appliedAt: string;
};

export default function ApplicationsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandAll, setExpandAll] = useState(false);

  const { data: applications = [], isLoading, error } = useQuery<Application[]>({
    queryKey: ['/api/applications/current'],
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
        <JobCard
          key={application.id}
          job={{
            id: application.job.id,
            title: application.job.title,
            hospital: application.job.hospital,
            specialty: application.job.specialty,
            salary: application.job.salary,
            duration: application.job.duration,
            shiftType: application.job.shiftType,
            description: application.job.description,
            requirements: application.job.requirements
          }}
          expandAll={expandAll}
          onApply={() => {}} // Not needed for applications view
          onWithdraw={() => handleWithdraw(application.id)}
          isApplying={withdrawMutation.isPending}
          hasApplied={true}
          applicationStatus={application.status}
        />
      ))}
    </div>
  );
}