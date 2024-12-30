import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Pencil, Users, ChevronUp, ChevronDown, Loader2, UserPlus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { SelectJob } from "@db/schema";
import { useLocation } from "wouter";

const jobSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  salary: z.string().min(1, "Salary is required"),
  duration: z.string().min(1, "Duration is required"),
  specialty: z.string().min(1, "Specialty is required"),
  requirements: z.string().min(1, "Requirements is required"),
  shiftType: z.string().min(1, "Shift Type is required"),
});

type JobFormValues = z.infer<typeof jobSchema>;

type SortField = 'title' | 'specialty' | 'salary' | 'duration' | 'status' | 'applicantCount' | 'shiftType';
type SortDirection = 'asc' | 'desc';

export default function JobManagementPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<SelectJob | null>(null);
  const [sortField, setSortField] = useState<SortField>('title');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const { data: jobs, isLoading } = useQuery<(SelectJob & { applicantCount: number })[]>({
    queryKey: ["/api/jobs"],
  });

  const handleSort = (field: SortField) => {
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

  // Create job mutation
  const createJob = useMutation({
    mutationFn: async (values: JobFormValues) => {
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          ...values,
          salary: parseFloat(values.salary),
        }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      setIsCreateDialogOpen(false);
      toast({
        title: "Success",
        description: "Job created successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to create job",
      });
    },
  });

  // Update job mutation
  const updateJob = useMutation({
    mutationFn: async ({ id, values }: { id: number; values: JobFormValues }) => {
      const response = await fetch(`/api/jobs/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          ...values,
          salary: parseFloat(values.salary),
        }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      setIsEditDialogOpen(false);
      setEditingJob(null);
      toast({
        title: "Success",
        description: "Job updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to update job",
      });
    },
  });

  // Add new mutation for creating sample applicants
  const createSampleApplicants = useMutation({
    mutationFn: async (jobIds: number[]) => {
      const response = await fetch("/api/seed-applicants", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ jobIds }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      toast({
        title: "Success",
        description: "Sample applicants created successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to create sample applicants",
      });
    },
  });

  const createForm = useForm<JobFormValues>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      title: "",
      description: "",
      salary: "",
      duration: "",
      specialty: "",
      requirements: "",
      shiftType: "",
    },
  });

  const editForm = useForm<JobFormValues>({
    resolver: zodResolver(jobSchema),
    defaultValues: {
      title: "",
      description: "",
      salary: "",
      duration: "",
      specialty: "",
      requirements: "",
      shiftType: "",
    },
  });

  const onCreateSubmit = (values: JobFormValues) => {
    createJob.mutate(values);
  };

  const onEditSubmit = (values: JobFormValues) => {
    if (!editingJob) return;
    updateJob.mutate({ id: editingJob.id, values });
  };

  const handleEdit = (job: SelectJob) => {
    setEditingJob(job);
    editForm.reset({
      title: job.title,
      description: job.description,
      salary: job.salary.toString(),
      duration: job.duration,
      specialty: job.specialty,
      requirements: job.requirements,
      shiftType: job.shiftType,
    });
    setIsEditDialogOpen(true);
  };

  const handleViewApplicants = (jobId: number) => {
    setLocation(`/hospital/jobs/${jobId}/applicants`);
  };

  // Add handler for generating sample applicants
  const handleGenerateSampleApplicants = async () => {
    if (!jobs) return;

    // Select 10 random jobs or all jobs if less than 10
    const jobIds = [...jobs]
      .sort(() => 0.5 - Math.random())
      .slice(0, Math.min(10, jobs.length))
      .map(job => job.id);

    createSampleApplicants.mutate(jobIds);
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ChevronUp className="h-4 w-4 text-muted-foreground/50" />;
    return sortDirection === 'asc' ?
      <ChevronUp className="h-4 w-4" /> :
      <ChevronDown className="h-4 w-4" />;
  };

  const JobForm = ({ form, onSubmit, isSubmitting, submitText }: {
    form: any;
    onSubmit: (values: JobFormValues) => void;
    isSubmitting: boolean;
    submitText: string;
  }) => (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Enter job title" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea {...field} placeholder="Enter job description" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="salary"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Salary</FormLabel>
              <FormControl>
                <Input {...field} type="number" placeholder="Enter salary" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="duration"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Duration</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g., 3 months, 6 months" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="specialty"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Specialty</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g., Critical Care, Emergency" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="requirements"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Requirements</FormLabel>
              <FormControl>
                <Textarea {...field} placeholder="Enter job requirements" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="shiftType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Shift Type</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g., Day, Night, Rotating" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          {submitText}
        </Button>
      </form>
    </Form>
  );

  return (
    <div className="container mx-auto py-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-4">
          <CardTitle className="text-lg font-medium">Job Listings</CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="h-9"
              onClick={handleGenerateSampleApplicants}
              disabled={createSampleApplicants.isPending}
            >
              {createSampleApplicants.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <UserPlus className="h-4 w-4 mr-2" />
              )}
              Generate Sample Applicants
            </Button>
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button className="h-9 bg-primary hover:bg-primary/90">
                  <Plus className="h-4 w-4 mr-2" />
                  Create New Job
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Job</DialogTitle>
                  <DialogDescription>
                    Fill in the details below to create a new job listing.
                  </DialogDescription>
                </DialogHeader>
                <JobForm
                  form={createForm}
                  onSubmit={onCreateSubmit}
                  isSubmitting={createJob.isPending}
                  submitText="Create Job"
                />
              </DialogContent>
            </Dialog>
          </div>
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
                <TableHead
                  className="cursor-pointer"
                  onClick={() => handleSort('applicantCount')}
                >
                  <div className="flex items-center gap-2">
                    Applicants
                    <SortIcon field="applicantCount" />
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedJobs.map((job) => (
                <TableRow key={job.id} className="h-12">
                  <TableCell className="py-2">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleEdit(job)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleViewApplicants(job.id)}
                      >
                        <Users className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="py-2">{job.title}</TableCell>
                  <TableCell className="py-2">{job.specialty}</TableCell>
                  <TableCell className="py-2">
                    {job.shiftType.charAt(0).toUpperCase() + job.shiftType.slice(1)}
                  </TableCell>
                  <TableCell className="py-2">${job.salary}</TableCell>
                  <TableCell className="py-2">{job.duration}</TableCell>
                  <TableCell className="py-2">{job.status}</TableCell>
                  <TableCell className="py-2">{job.applicantCount || 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Job</DialogTitle>
            <DialogDescription>
              Update the job listing details below.
            </DialogDescription>
          </DialogHeader>
          <JobForm
            form={editForm}
            onSubmit={onEditSubmit}
            isSubmitting={updateJob.isPending}
            submitText="Update Job"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}