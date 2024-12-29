import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Calendar, ChevronDown } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import type { Job } from "@/lib/types";

interface JobCardProps {
  job: Job;
  isExpanded: boolean;
  onToggle: (expanded: boolean) => void;
}

export default function JobCard({ job, isExpanded, onToggle }: JobCardProps) {
  const { toast } = useToast();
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

  if (!job.hospital) {
    return null;
  }

  const weeklyRate = Number(job.salary);
  const formattedWeeklyRate = weeklyRate.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  });

  return (
    <div className="border rounded-lg hover:border-primary/50 transition-colors">
      <button 
        onClick={() => onToggle(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-muted/5"
      >
        <div className="flex-1 text-left">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium">{job.title}</h3>
            <span className="text-sm font-semibold text-primary">
              {formattedWeeklyRate}/week
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{job.hospital.name}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-2.5 py-0.5 text-xs rounded-full bg-primary/10 text-primary whitespace-nowrap">
            {job.specialty}
          </span>
          <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {isExpanded && (
        <div className="px-4 pb-4">
          <div className="space-y-3 pt-2">
            <div className="grid gap-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{job.hospital.name}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <DollarSign className="h-3.5 w-3.5 shrink-0" />
                <span>{formattedWeeklyRate}/week</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span>{job.duration}</span>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <p className="text-muted-foreground">{job.description}</p>
              <div>
                <h4 className="font-medium mb-1">Requirements:</h4>
                <p className="text-xs text-muted-foreground">{job.requirements}</p>
              </div>
            </div>

            <div className="pt-2">
              <Button 
                className="w-full h-8 text-xs" 
                variant="default"
                onClick={() => applyMutation.mutate()}
                disabled={applyMutation.isPending}
              >
                {applyMutation.isPending ? "Applying..." : "Apply Now"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}