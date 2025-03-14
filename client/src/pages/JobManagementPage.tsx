import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Pencil, Users, ChevronUp, ChevronDown, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { Job, ShiftTypeDetail } from "@/lib/types"; // Assuming ShiftTypeDetail is defined here
import { useLocation } from "wouter";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useUser } from "@/hooks/use-user";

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

type SortField = 'title' | 'specialty' | 'salary' | 'duration' | 'status' | 'applicantCount' | 'shiftType' | 'postedAt';
type SortDirection = 'asc' | 'desc';

interface JobFormProps {
  form: ReturnType<typeof useForm<JobFormValues>>;
  onSubmit: (values: JobFormValues) => void;
  isSubmitting: boolean;
  submitText: string;
}

function JobForm({ form, onSubmit, isSubmitting, submitText }: JobFormProps) {
  return (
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
                <Input {...field} placeholder="e.g., Day Shift, Night Shift" />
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
}

const formatJobStatus = (status: string) => {
  return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
};

// Update the format shift type function to use ShiftTypeDetail
const formatShiftType = (shiftType: ShiftTypeDetail | undefined): string => {
  if (!shiftType) return 'Unknown Shift';
  return shiftType.name;
};

export default function JobManagementPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [sortField, setSortField] = useState<SortField>('title');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [activeTab, setActiveTab] = useState('all');

  // Get the current user and their hospital data
  const { user } = useUser();
  const { data: hospital } = useQuery({
    queryKey: [`/api/hospitals/${user?.hospitalId}`],
    enabled: !!user?.hospitalId,
  });

  const { data: jobs, isLoading } = useQuery<Job[]>({
    queryKey: [user?.hospitalId ? `/api/jobs?hospitalId=${user.hospitalId}` : null],
    enabled: !!user?.hospitalId,
  });

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortData = (data: Job[]) => {
    return [...data].sort((a, b) => {
      const direction = sortDirection === 'asc' ? 1 : -1;
      if (sortField === 'salary') {
        return (Number(a[sortField]) - Number(b[sortField])) * direction;
      }
      if (sortField === 'applicantCount') {
        const aCount = a.applications?.filter(app => app.status !== 'withdrawn').length || 0;
        const bCount = b.applications?.filter(app => app.status !== 'withdrawn').length || 0;
        return (aCount - bCount) * direction;
      }
      if (sortField === 'postedAt') {
        return (new Date(a.postedAt).getTime() - new Date(b.postedAt).getTime()) * direction;
      }
      return String(a[sortField]).localeCompare(String(b[sortField])) * direction;
    });
  };

  // Update jobs with applicants filtering to only show jobs from this hospital
  const jobsWithApplicants = jobs?.filter(job =>
    job.hospitalId === user?.hospitalId &&
    (job.applications?.filter(app => app.status !== 'withdrawn').length || 0) > 0
  ) || [];

  const jobsWithoutApplicants = jobs?.filter(job =>
    job.hospitalId === user?.hospitalId &&
    !job.applications?.filter(app => app.status !== 'withdrawn').length
  ) || [];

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

  const handleEdit = (job: Job) => {
    setEditingJob(job);
    editForm.reset({
      title: job.title,
      description: job.description,
      salary: job.salary.toString(),
      duration: job.duration,
      specialty: job.specialty,
      requirements: job.requirements,
      shiftType: job.shiftType?.name || '', // Convert ShiftTypeDetail to string
    });
    setIsEditDialogOpen(true);
  };

  const handleViewApplicants = (jobId: number) => {
    setLocation(`/hospital/jobs/${jobId}/applicants`);
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ChevronUp className="h-4 w-4 text-muted-foreground/50" />;
    return sortDirection === 'asc' ?
      <ChevronUp className="h-4 w-4" /> :
      <ChevronDown className="h-4 w-4" />;
  };

  function JobTable({ data }: { data: Job[] }) {
    return (
      <div className="relative h-[calc(100vh-16rem)] overflow-auto border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky top-0 bg-background z-10 whitespace-nowrap">
                Actions
              </TableHead>
              <TableHead
                className="sticky top-0 bg-background z-10 cursor-pointer whitespace-nowrap"
                onClick={() => handleSort('title')}
              >
                <div className="flex items-center gap-2">
                  Title
                  <SortIcon field="title" />
                </div>
              </TableHead>
              <TableHead
                className="sticky top-0 bg-background z-10 cursor-pointer whitespace-nowrap"
                onClick={() => handleSort('specialty')}
              >
                <div className="flex items-center gap-2">
                  Specialty
                  <SortIcon field="specialty" />
                </div>
              </TableHead>
              <TableHead
                className="sticky top-0 bg-background z-10 cursor-pointer whitespace-nowrap"
                onClick={() => handleSort('shiftType')}
              >
                <div className="flex items-center gap-2">
                  Shift Type
                  <SortIcon field="shiftType" />
                </div>
              </TableHead>
              <TableHead
                className="sticky top-0 bg-background z-10 cursor-pointer whitespace-nowrap"
                onClick={() => handleSort('salary')}
              >
                <div className="flex items-center gap-2">
                  Salary
                  <SortIcon field="salary" />
                </div>
              </TableHead>
              <TableHead
                className="sticky top-0 bg-background z-10 cursor-pointer whitespace-nowrap"
                onClick={() => handleSort('duration')}
              >
                <div className="flex items-center gap-2">
                  Duration
                  <SortIcon field="duration" />
                </div>
              </TableHead>
              <TableHead
                className="sticky top-0 bg-background z-10 cursor-pointer whitespace-nowrap"
                onClick={() => handleSort('postedAt')}
              >
                <div className="flex items-center gap-2">
                  Start Date
                  <SortIcon field="postedAt" />
                </div>
              </TableHead>
              <TableHead
                className="sticky top-0 bg-background z-10 cursor-pointer whitespace-nowrap"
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
            {sortData(data).map((job) => {
              const activeApplications = job.applications?.filter(
                app => app.status !== 'withdrawn'
              ) || [];
              const hasActiveApplicants = activeApplications.length > 0;

              return (
                <TableRow key={job.id} className={hasActiveApplicants ? "bg-blue-50" : ""}>
                  <TableCell className="py-1.5">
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
                        className={`h-8 w-8 relative ${hasActiveApplicants ? 'bg-blue-100' : ''}`}
                        onClick={() => handleViewApplicants(job.id)}
                      >
                        <Users className={`h-4 w-4 ${hasActiveApplicants ? 'text-blue-600' : ''}`} />
                        {hasActiveApplicants && (
                          <span className="absolute -top-1 -right-1 bg-blue-500 text-white rounded-full w-4 h-4 text-xs flex items-center justify-center">
                            {activeApplications.length}
                          </span>
                        )}
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="py-1.5">{job.title}</TableCell>
                  <TableCell className="py-1.5">{job.specialty}</TableCell>
                  <TableCell className="py-1.5">
                    {formatShiftType(job.shiftType)}
                  </TableCell>
                  <TableCell className="py-1.5">{formatCurrency(job.salary)}</TableCell>
                  <TableCell className="py-1.5">{job.duration}</TableCell>
                  <TableCell className="py-1.5">{new Date(job.postedAt).toLocaleDateString()}</TableCell>
                  <TableCell className="py-1.5">
                    <Badge
                      variant="secondary"
                      className="bg-blue-100 text-blue-800 capitalize py-0.5"
                    >
                      {formatJobStatus(job.status)}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container mx-auto py-2">
        <Card>
          <CardHeader className="px-4 py-1">
            <div className="flex justify-between items-center gap-2">
              <h1 className="text-lg font-semibold text-foreground">
                Loading Job Listings...
              </h1>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-2">
      <Card>
        <CardHeader className="px-4 py-1">
          <div className="flex justify-end items-center gap-2"> {/* Changed justify-between to justify-end */}
            <div className="flex items-center gap-2">
              <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="secondary">Create New Listing</Button>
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
              <Button
                variant="secondary"
                onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/jobs"] })}
              >
                Refresh
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-4 pt-1">
          <Tabs defaultValue="all" className="w-full" onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-8">
              <TabsTrigger value="all">
                All Listings ({jobs?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="with-applicants">
                Applications ({jobsWithApplicants.length})
              </TabsTrigger>
              <TabsTrigger value="without-applicants">
                Open ({jobsWithoutApplicants.length})
              </TabsTrigger>
              <TabsTrigger value="expired" disabled>
                Expired
              </TabsTrigger>
              <TabsTrigger value="archived" disabled>
                Archived
              </TabsTrigger>
              <TabsTrigger value="draft" disabled>
                Draft
              </TabsTrigger>
              <TabsTrigger value="templates" disabled>
                Templates
              </TabsTrigger>
              <TabsTrigger value="filled" disabled>
                Filled
              </TabsTrigger>
            </TabsList>
            <TabsContent value="all">
              <JobTable data={sortData(jobs || [])} />
            </TabsContent>
            <TabsContent value="with-applicants">
              <JobTable data={sortData(jobsWithApplicants)} />
            </TabsContent>
            <TabsContent value="without-applicants">
              <JobTable data={sortData(jobsWithoutApplicants)} />
            </TabsContent>
            <TabsContent value="expired">
              <div className="p-4 text-center text-muted-foreground">
                Coming soon
              </div>
            </TabsContent>
            <TabsContent value="archived">
              <div className="p-4 text-center text-muted-foreground">
                Coming soon
              </div>
            </TabsContent>
            <TabsContent value="draft">
              <div className="p-4 text-center text-muted-foreground">
                Coming soon
              </div>
            </TabsContent>
            <TabsContent value="templates">
              <div className="p-4 text-center text-muted-foreground">
                Coming soon
              </div>
            </TabsContent>
            <TabsContent value="filled">
              <div className="p-4 text-center text-muted-foreground">
                Coming soon
              </div>
            </TabsContent>
          </Tabs>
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