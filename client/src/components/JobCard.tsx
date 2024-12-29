import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Calendar } from "lucide-react";
import { useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

interface JobCardProps {
  job: {
    id: number;
    title: string;
    hospital: string;
    salary: number;
    duration: string;
    location: { lat: number; lng: number };
    specialty: string;
    description: string;
    requirements: string;
  };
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

  useEffect(() => {
    // Sync the accordion state with parent's expanded state
    const value = isExpanded ? `job-${job.id}` : "";
    const trigger = document.querySelector(`[data-state][value="job-${job.id}"]`);
    if (trigger) {
      trigger.setAttribute("data-state", isExpanded ? "open" : "closed");
    }
  }, [isExpanded, job.id]);

  return (
    <Accordion 
      type="single" 
      collapsible 
      className="w-full"
      value={isExpanded ? `job-${job.id}` : ""}
      onValueChange={(value) => onToggle(value === `job-${job.id}`)}
    >
      <AccordionItem value={`job-${job.id}`} className="border rounded-lg">
        <AccordionTrigger className="px-4 py-3 hover:no-underline [&[data-state=open]>div]:pb-0">
          <div className="flex justify-between items-center w-full">
            <div className="text-left">
              <h3 className="text-sm font-medium">{job.title}</h3>
              <p className="text-xs text-muted-foreground">{job.hospital}</p>
            </div>
            <span className="px-2 py-0.5 text-xs rounded-full bg-primary/10 text-primary whitespace-nowrap">
              {job.specialty}
            </span>
          </div>
        </AccordionTrigger>
        <AccordionContent className="px-4 pb-4">
          <div className="space-y-3">
            <div className="grid gap-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{job.hospital}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <DollarSign className="h-3.5 w-3.5 shrink-0" />
                <span>${job.salary.toLocaleString()}/week</span>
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
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}