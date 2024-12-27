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
    <Card className="group hover:shadow-md transition-shadow">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <div>
            <h3 className="font-medium">{job.title}</h3>
            <p className="text-sm text-muted-foreground">{job.hospital}</p>
          </div>
          <span className="px-2 py-1 text-xs rounded-full bg-primary/10 text-primary">
            {job.specialty}
          </span>
        </div>
      </CardHeader>

      <CardContent className="pb-2">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" />
            <span>Location details available</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <DollarSign className="h-4 w-4 shrink-0" />
            <span>${job.salary.toLocaleString()}/week</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4 shrink-0" />
            <span>{job.duration}</span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="pt-2">
        <Button className="w-full" variant="default">View Details</Button>
      </CardFooter>
    </Card>
  );
}