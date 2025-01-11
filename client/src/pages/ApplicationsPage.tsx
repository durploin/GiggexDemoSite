import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import JobCard from "@/components/JobCard";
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
} from "@/components/ui/alert-dialog";

interface UserApplication {
  id: number;
  status: string;
  coverLetter?: string;
  preferredStartDate?: string;
  yearsOfExperience?: number;
}

interface Application {
  id: number;
  status: string;
  appliedAt: string;
  updatedAt: string;
  notes?: string;
  userApplication: UserApplication;
  job: {
    id: number;
    title: string;
    description: string;
    salary: number | string;
    duration: string;
    requirements: string;
    status: string;
    shiftType: string;
    hospital?: {
      id: number;
      name: string;
      location?: {
        lat: number;
        lng: number;
      };
    };
    specialty?: {
      id: number;
      name: string;
    };
  };
}

export default function ApplicationsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandAll, setExpandAll] = useState(false);
  const [selectedTab, setSelectedTab] = useState("active");
  const [applicationToWithdraw, setApplicationToWithdraw] = useState<number | null>(null);

  const { data: applications = [], isLoading, error } = useQuery<Application[]>({
    queryKey: ['/api/applications/current'],
    retry: false,
    staleTime: 0,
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

  const activeApplications = applications.filter(app => app.status !== 'withdrawn');
  const withdrawnApplications = applications.filter(app => app.status === 'withdrawn');

  const noApplicationsMessage = (
    <div className="p-4 rounded-lg border border-muted bg-muted/10 text-muted-foreground">
      No applications found in this category.
    </div>
  );

  const formatJobForCard = (application: Application) => {
    const { job } = application;
    if (!job) {
      return {
        id: -1,
        title: "Unknown Job",
        hospitalId: -1,
        description: "Job details not available",
        salary: 0,
        duration: "Unknown",
        specialty: "Unknown",
        requirements: "Unknown",
        shiftType: "Unknown",
        status: "expired",
        postedAt: new Date().toISOString(),
      };
    }

    return {
      id: job.id,
      title: job.title,
      hospitalId: job.hospital?.id || -1,
      hospital: job.hospital,
      description: job.description,
      salary: typeof job.salary === 'string' 
        ? parseInt(job.salary) 
        : job.salary,
      duration: job.duration,
      specialty: job.specialty?.name || "Unknown",
      requirements: job.requirements,
      shiftType: job.shiftType,
      status: job.status,
      postedAt: application.appliedAt,
    };
  };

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
            <div className="space-y-4">
              {activeApplications.map((application) => (
                <JobCard
                  key={application.id}
                  job={formatJobForCard(application)}
                  expandAll={expandAll}
                  onApply={() => {}} 
                  onWithdraw={() => setApplicationToWithdraw(application.id)}
                  isApplying={withdrawMutation.isPending}
                  hasApplied={true}
                  applicationStatus={application.status}
                  applicationDetails={{
                    coverLetter: application.userApplication.coverLetter,
                    preferredStartDate: application.userApplication.preferredStartDate,
                    yearsOfExperience: application.userApplication.yearsOfExperience,
                    appliedAt: application.appliedAt,
                  }}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="withdrawn" className="space-y-4 mt-4">
          {withdrawnApplications.length === 0 ? noApplicationsMessage : (
            <div className="space-y-4">
              {withdrawnApplications.map((application) => (
                <JobCard
                  key={application.id}
                  job={formatJobForCard(application)}
                  expandAll={expandAll}
                  onApply={() => {}} 
                  isApplying={false}
                  hasApplied={true}
                  applicationStatus={application.status}
                  applicationDetails={{
                    coverLetter: application.userApplication.coverLetter,
                    preferredStartDate: application.userApplication.preferredStartDate,
                    yearsOfExperience: application.userApplication.yearsOfExperience,
                    appliedAt: application.appliedAt,
                  }}
                />
              ))}
            </div>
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