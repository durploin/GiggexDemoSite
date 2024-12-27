import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Calendar } from "lucide-react";
import { useEffect } from "react";

interface JobCardProps {
  job: {
    id: number;
    title: string;
    hospital: string;
    salary: number;
    duration: string;
    location: { lat: number; lng: number };
    specialty: string;
  };
  isExpanded: boolean;
  onToggle: (expanded: boolean) => void;
}

export default function JobCard({ job, isExpanded, onToggle }: JobCardProps) {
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
      <AccordionItem value={`job-${job.id}`} className="border rounded-lg mb-2">
        <AccordionTrigger className="px-3 py-2 hover:no-underline">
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
        <AccordionContent className="px-3 pb-3">
          <div className="space-y-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>Location details available</span>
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
            <Button className="w-full h-8 text-xs" variant="default">View Details</Button>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}