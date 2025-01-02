import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import JobCard from "@/components/JobCard";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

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
  const [selectedTab, setSelectedTab] = useState("active");
  const [applicationToWithdraw, setApplicationToWithdraw] = useState<number | null>(null);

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
      setApplicationToWithdraw(null);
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

  const activeApplications = applications.filter(app => app.status !== 'withdrawn');
  const withdrawnApplications = applications.filter(app => app.status === 'withdrawn');

  const noApplicationsMessage = (
    <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
      No applications found in this category.
    </div>
  );

  return (
    <div className="space-y-4 container mx-auto py-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">My Applications</h1>
        <Button
          variant="secondary"
          onClick={() => setExpandAll(!expandAll)}
        >
          {expandAll ? "Collapse All" : "Expand All"}
        </Button>
      </div>

      <Tabs defaultValue="active" value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="active">
            Active Applications ({activeApplications.length})
          </TabsTrigger>
          <TabsTrigger value="withdrawn">
            Withdrawn ({withdrawnApplications.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="space-y-4 mt-4">
          {activeApplications.length === 0 ? noApplicationsMessage : (
            activeApplications.map((application) => (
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
                onWithdraw={() => setApplicationToWithdraw(application.id)}
                isApplying={withdrawMutation.isPending}
                hasApplied={true}
                applicationStatus={application.status}
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="withdrawn" className="space-y-4 mt-4">
          {withdrawnApplications.length === 0 ? noApplicationsMessage : (
            withdrawnApplications.map((application) => (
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
                isApplying={false}
                hasApplied={true}
                applicationStatus={application.status}
              />
            ))
          )}
        </TabsContent>
      </Tabs>

      <AlertDialog 
        open={applicationToWithdraw !== null}
        onOpenChange={(open) => !open && setApplicationToWithdraw(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw Application</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to withdraw this application? This action can't be undone.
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