import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  FileWarning,
  Plus,
  FileCheck,
  RefreshCw,
  Clock,
  File,
} from "lucide-react";
import DocumentUploadForm from "@/components/DocumentUploadForm";

type CredentialResponse = {
  credential: {
    id: number;
    categoryId: number;
    title: string;
    status: string;
    description: string | null;
    issuingAuthority: string | null;
    issueDate: string | null;
    expirationDate: string | null;
    identifier: string | null;
    verificationStatus: string;
    createdAt: string;
    updatedAt: string;
    documents: Array<{
      id: number;
      documentType: string;
      fileName: string;
      verificationStatus: string;
    }>;
  };
  category: {
    id: number;
    name: string;
    description: string | null;
    required: boolean;
  };
};

type Category = {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
};

const credentialSchema = z.object({
  categoryId: z.number(),
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  issuingAuthority: z.string().optional(),
  issueDate: z.string().optional(),
  expirationDate: z.string().optional(),
  identifier: z.string().optional(),
});

function getFileIcon(fileName: string) {
  return <File className="h-4 w-4" />;
}

export default function MyCredentialsPage() {
  const [isAddCredentialOpen, setIsAddCredentialOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof credentialSchema>>({
    resolver: zodResolver(credentialSchema),
    defaultValues: {
      categoryId: 0,
      title: "",
      description: "",
      issuingAuthority: "",
      issueDate: "",
      expirationDate: "",
      identifier: "",
    },
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["/api/credential-categories"],
  });

  const { data: credentialResponses = [] } = useQuery<CredentialResponse[]>({
    queryKey: ["/api/credentials"],
  });

  // Create a map of credentials by category
  const credentialsByCategory = credentialResponses.reduce((acc, response) => {
    const categoryId = response.category.id;
    if (!acc[categoryId]) {
      acc[categoryId] = [];
    }
    acc[categoryId].push(response);
    return acc;
  }, {} as Record<number, CredentialResponse[]>);

  const addCredentialMutation = useMutation({
    mutationFn: async (data: z.infer<typeof credentialSchema>) => {
      const response = await fetch("/api/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/credentials"] });
      setIsAddCredentialOpen(false);
      form.reset();
      toast({
        title: "Success",
        description: "Credential added successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteCredentialMutation = useMutation({
    mutationFn: async (credentialId: number) => {
      const response = await fetch(`/api/credentials/${credentialId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/credentials"] });
      toast({
        title: "Success",
        description: "Credential deleted successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: z.infer<typeof credentialSchema>) => {
    addCredentialMutation.mutate(data);
  };

  const totalRequired = categories.filter(cat => cat.required).length;
  const completedRequired = credentialResponses.reduce((acc, response) => {
    if (response.credential.status === "active" &&
        categories.find(cat => cat.id === response.credential.categoryId)?.required) {
      return acc + 1;
    }
    return acc;
  }, 0);

  const completionPercentage = totalRequired > 0
    ? Math.round((completedRequired / totalRequired) * 100)
    : 0;

  return (
    <div className="container mx-auto py-6 space-y-8">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-semibold mb-2">My Credentials</h1>
          <p className="text-muted-foreground">
            Manage and track your professional credentials
          </p>
        </div>
        <Dialog open={isAddCredentialOpen} onOpenChange={setIsAddCredentialOpen}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              Add Credential
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Credential</DialogTitle>
              <DialogDescription>
                Enter the details of your credential below
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <FormControl>
                        <select
                          className="w-full p-2 border rounded"
                          {...field}
                          onChange={(e) => field.onChange(Number(e.target.value))}
                        >
                          <option value="">Select a category</option>
                          {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsAddCredentialOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">
                    Add Credential
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Completion Status
            </CardTitle>
            <FileCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Progress value={completionPercentage} />
              <p className="text-xs text-muted-foreground">
                {completedRequired} of {totalRequired} required credentials completed
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pending Verification
            </CardTitle>
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {credentialResponses.filter(c => c.credential.verificationStatus === "pending").length}
            </div>
            <p className="text-xs text-muted-foreground">
              Documents awaiting verification
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Expiring Soon
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {credentialResponses.filter(c => {
                if (!c.credential.expirationDate) return false;
                const expDate = new Date(c.credential.expirationDate);
                const thirtyDaysFromNow = new Date();
                thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
                return expDate <= thirtyDaysFromNow;
              }).length}
            </div>
            <p className="text-xs text-muted-foreground">
              Credentials expiring in next 30 days
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        {categories.map(category => {
          const categoryCredentials = credentialsByCategory[category.id] || [];

          return (
            <Card key={category.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{category.name}</CardTitle>
                    <CardDescription>{category.description}</CardDescription>
                  </div>
                  {category.required && (
                    <Badge variant="secondary">Required</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {categoryCredentials.length === 0 ? (
                  <Alert>
                    <FileWarning className="h-4 w-4" />
                    <AlertTitle>No credentials added</AlertTitle>
                    <AlertDescription>
                      Click the button below to add your first credential in this category.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <div className="space-y-4">
                    {categoryCredentials.map(response => (
                      <div key={response.credential.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <h3 className="font-medium">{response.credential.title}</h3>
                          <p className="text-sm text-muted-foreground">
                            {response.credential.documents?.length || 0} document(s) attached
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              response.credential.status === "active"
                                ? "default"
                                : response.credential.status === "expired"
                                ? "destructive"
                                : "secondary"
                            }
                          >
                            {response.credential.status}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteCredentialMutation.mutate(response.credential.id)}
                          >
                            Delete
                          </Button>
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                Upload Document
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Upload Document</DialogTitle>
                                <DialogDescription>
                                  Upload a document for {response.credential.title}
                                </DialogDescription>
                              </DialogHeader>
                              <DocumentUploadForm
                                credentialId={response.credential.id}
                                onSuccess={() => {
                                  queryClient.invalidateQueries({ queryKey: ["/api/credentials"] });
                                }}
                                onCancel={() => {
                                  const closeButton = document.querySelector('[role="dialog"] button[aria-label="Close"]');
                                  if (closeButton instanceof HTMLElement) {
                                    closeButton.click();
                                  }
                                }}
                              />
                            </DialogContent>
                          </Dialog>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-4">
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      form.reset({ categoryId: category.id });
                      setIsAddCredentialOpen(true);
                    }}
                  >
                    Add {category.name}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}