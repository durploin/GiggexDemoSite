import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Calendar } from "lucide-react";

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
}

export default function JobCard({ job }: JobCardProps) {
  return (
    <Card className="group hover:shadow-sm transition-shadow">
      <CardHeader className="p-3 pb-0">
        <div className="flex justify-between items-start gap-2">
          <div>
            <h3 className="text-sm font-medium">{job.title}</h3>
            <p className="text-xs text-muted-foreground">{job.hospital}</p>
          </div>
          <span className="px-2 py-0.5 text-xs rounded-full bg-primary/10 text-primary whitespace-nowrap">
            {job.specialty}
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-3 pt-2">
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
      </CardContent>

      <CardFooter className="p-3 pt-0">
        <Button className="w-full h-8 text-xs" variant="default">View Details</Button>
      </CardFooter>
    </Card>
  );
}