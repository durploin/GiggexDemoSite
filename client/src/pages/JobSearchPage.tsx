import { useState } from 'react';
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronUp, ChevronDown, Loader2 } from "lucide-react";
import type { SelectJob } from "@db/schema";
import { useUser } from "@/hooks/use-user";

export default function JobSearchPage() {
  const { user } = useUser();
  const [sortField, setSortField] = useState<'title' | 'specialty' | 'salary' | 'duration' | 'status' | 'shiftType'>('title');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const defaultLocation = user?.defaultLocation || { lat: 37.7749, lng: -122.4194 }; // SF coordinates
  const defaultRadius = user?.defaultRadius || 50;

  const { data: jobs, isLoading } = useQuery<SelectJob[]>({
    queryKey: ["/api/jobs", defaultLocation.lat, defaultLocation.lng, defaultRadius],
  });

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedJobs = jobs ? [...jobs].sort((a, b) => {
    const direction = sortDirection === 'asc' ? 1 : -1;
    if (sortField === 'salary') {
      return (Number(a[sortField]) - Number(b[sortField])) * direction;
    }
    return String(a[sortField]).localeCompare(String(b[sortField])) * direction;
  }) : [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const SortIcon = ({ field }: { field: typeof sortField }) => {
    if (sortField !== field) return <ChevronUp className="h-4 w-4 text-muted-foreground/50" />;
    return sortDirection === 'asc' ?
      <ChevronUp className="h-4 w-4" /> :
      <ChevronDown className="h-4 w-4" />;
  };

  return (
    <div className="container mx-auto py-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-4">
          <CardTitle className="text-lg font-medium">Available Jobs</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="h-10">
                <TableHead className="w-[100px]">Actions</TableHead>
                <TableHead
                  className="cursor-pointer"
                  onClick={() => handleSort('title')}
                >
                  <div className="flex items-center gap-2">
                    Title
                    <SortIcon field="title" />
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer"
                  onClick={() => handleSort('specialty')}
                >
                  <div className="flex items-center gap-2">
                    Specialty
                    <SortIcon field="specialty" />
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer"
                  onClick={() => handleSort('shiftType')}
                >
                  <div className="flex items-center gap-2">
                    Shift Type
                    <SortIcon field="shiftType" />
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer"
                  onClick={() => handleSort('salary')}
                >
                  <div className="flex items-center gap-2">
                    Salary
                    <SortIcon field="salary" />
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer"
                  onClick={() => handleSort('duration')}
                >
                  <div className="flex items-center gap-2">
                    Duration
                    <SortIcon field="duration" />
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer"
                  onClick={() => handleSort('status')}
                >
                  <div className="flex items-center gap-2">
                    Status
                    <SortIcon field="status" />
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedJobs.map((job) => (
                <TableRow key={job.id} className="h-12">
                  <TableCell className="py-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {/* TODO: Implement apply functionality */}}
                    >
                      Apply Now
                    </Button>
                  </TableCell>
                  <TableCell className="py-2">{job.title}</TableCell>
                  <TableCell className="py-2">{job.specialty}</TableCell>
                  <TableCell className="py-2">
                    {job.shiftType.charAt(0).toUpperCase() + job.shiftType.slice(1)}
                  </TableCell>
                  <TableCell className="py-2">${job.salary}</TableCell>
                  <TableCell className="py-2">{job.duration}</TableCell>
                  <TableCell className="py-2">{job.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
