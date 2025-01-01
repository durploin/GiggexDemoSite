import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Calendar } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import type { Job } from "@/lib/types";
import { useState, useEffect } from "react";

interface JobCardProps {
  job: Job;
  expandAll: boolean;
}

export default function JobCard({ job, expandAll }: JobCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { toast } = useToast();

  // Update isExpanded when expandAll changes
  useEffect(() => {
    setIsExpanded(expandAll);
  }, [expandAll]);

  const applyMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/jobs/${job.id}/apply`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text);
      }

      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Application Submitted",
        description: "Your application has been submitted successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to submit application",
      });
    },
  });

  const weeklyRate = Number(job.salary);
  const formattedWeeklyRate = `$${weeklyRate.toLocaleString()}/week`;

  // Format shift type to be properly capitalized and remove underscores
  const formattedShiftType = job.shiftType === 'on_call' ? 'Call' : 
    job.shiftType.charAt(0).toUpperCase() + job.shiftType.slice(1);

  const toggleCard = (e: React.MouseEvent) => {
    // Don't toggle if clicking the Apply button
    if (!(e.target instanceof HTMLButtonElement)) {
      setIsExpanded(!isExpanded);
    }
  };

  return (
    <div 
      className="border rounded-lg hover:border-primary/50 transition-colors cursor-pointer"
      onClick={toggleCard}
    >
      <div className="px-4 py-3 flex items-center justify-between hover:bg-muted/5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium">{job.title}</h3>
            <span className="text-sm font-medium text-primary">
              {formattedWeeklyRate}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{job.hospital?.name}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`px-2.5 py-0.5 text-xs rounded-full ${
            job.specialty === 'Critical Care' 
              ? 'bg-blue-50 text-blue-600' 
              : 'bg-green-50 text-green-600'
          }`}>
            {job.specialty}
          </span>
          <span className="px-2.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
            {formattedShiftType}
          </span>
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4">
          <div className="space-y-3 pt-2">
            <div className="grid gap-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" />
                <span>{job.hospital?.name}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <DollarSign className="h-3.5 w-3.5" />
                <span>{formattedWeeklyRate}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                <span>{job.duration}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{job.description}</p>
              <div>
                <h4 className="text-sm font-medium mb-1">Requirements:</h4>
                <p className="text-xs text-muted-foreground">{job.requirements}</p>
              </div>
            </div>

            <Button 
              type="submit"
              className="w-full h-8 text-xs bg-primary hover:bg-primary/90 text-primary-foreground" 
              onClick={(e) => {
                e.stopPropagation();
                applyMutation.mutate();
              }}
              disabled={applyMutation.isPending}
            >
              {applyMutation.isPending ? "Applying..." : "Apply Now"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}