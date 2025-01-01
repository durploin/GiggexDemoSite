import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { useState } from "react";

type Application = {
  id: number;
  status: string;
  notes: string | null;
  appliedAt: string;
  updatedAt: string;
  job: {
    title: string;
    hospital: {
      name: string;
    };
    specialty: string;
  };
};

const STATUS_COLORS = {
  applied: "bg-blue-100 text-blue-800",
  reviewing: "bg-yellow-100 text-yellow-800",
  interviewed: "bg-purple-100 text-purple-800",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  withdrawn: "bg-gray-100 text-gray-800",
} as const;

export default function ApplicationsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: applications = [], isLoading, error } = useQuery<Application[]>({
    queryKey: ['/api/applications'],
  });

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingStatus, setEditingStatus] = useState("");
  const [editingNotes, setEditingNotes] = useState("");

  const withdrawMutation = useMutation({
    mutationFn: async (applicationId: number) => {
      const response = await fetch(`/api/applications/${applicationId}/withdraw`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/applications'] });
      toast({
        title: "Application Withdrawn",
        description: "Your application has been withdrawn successfully.",
      });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to withdraw application",
      });
    },
  });

  async function updateApplication(id: number, status: string, notes: string) {
    const response = await fetch(`/api/applications/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status, notes }),
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    return response.json();
  }

  async function handleSave(id: number) {
    try {
      await updateApplication(id, editingStatus, editingNotes);
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['/api/applications'] });
      toast({
        title: "Application Updated",
        description: "Your application status has been updated successfully.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update application",
      });
    }
  }

  async function handleWithdraw(id: number) {
    try {
      await withdrawMutation.mutateAsync(id);
    } catch (error) {
      console.error('Failed to withdraw:', error);
    }
  }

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
          <CardHeader className="py-4">
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-base">
                  {application.job.title}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {application.job.hospital.name}
                </p>
              </div>
              <Badge variant="secondary" className="text-xs">
                {application.job.specialty}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="py-4">
            {editingId === application.id ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Status</label>
                  <Select
                    value={editingStatus}
                    onValueChange={setEditingStatus}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="applied">Applied</SelectItem>
                      <SelectItem value="reviewing">Under Review</SelectItem>
                      <SelectItem value="interviewed">Interviewed</SelectItem>
                      <SelectItem value="accepted">Accepted</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                      <SelectItem value="withdrawn">Withdrawn</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Notes</label>
                  <Textarea
                    value={editingNotes}
                    onChange={(e) => setEditingNotes(e.target.value)}
                    placeholder="Add notes about your application..."
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleSave(application.id)}
                  >
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Badge 
                    variant="secondary" 
                    className={STATUS_COLORS[application.status as keyof typeof STATUS_COLORS]}
                  >
                    {application.status.charAt(0).toUpperCase() + application.status.slice(1)}
                  </Badge>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingId(application.id);
                        setEditingStatus(application.status);
                        setEditingNotes(application.notes || "");
                      }}
                    >
                      Update Status
                    </Button>
                    {application.status !== 'withdrawn' && (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleWithdraw(application.id)}
                        disabled={withdrawMutation.isPending}
                      >
                        {withdrawMutation.isPending ? "Withdrawing..." : "Withdraw"}
                      </Button>
                    )}
                  </div>
                </div>
                {application.notes && (
                  <div className="mt-2">
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {application.notes}
                    </p>
                  </div>
                )}
                <div className="text-xs text-muted-foreground">
                  Applied on {new Date(application.appliedAt).toLocaleDateString()}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}