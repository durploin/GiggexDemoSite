import { FC, useState } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Category {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
}

interface Document {
  id: number;
  file_name: string;
  file_url: string;
  created_at: string;
  verification_status: string;
  mime_type: string;
  credential_id: number;
  storage_path: string;
  uploaded_by: number;
}

function Documents() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeUploadType, setActiveUploadType] = useState<'license' | 'cv' | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Query for credential categories
  const { data: categories, isLoading } = useQuery<Category[]>({
    queryKey: ["/api/credential-categories"],
  });

  // Query for all documents
  const { data: documents = [] } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
    refetchInterval: false,
  });

  const createUploadMutation = (type: 'license' | 'cv') => useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', type === 'license' ? 'driver_lic' : 'cv');
      formData.append('documentTypeId', type === 'license' ? '49' : '50');

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Document uploaded",
        description: `Your ${activeUploadType === 'license' ? "driver's license" : "CV"} has been uploaded successfully.`,
      });
      setSelectedFile(null);
      setActiveUploadType(null);
      const fileInput = document.querySelector(`input#${activeUploadType}-file`) as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload document",
        variant: "destructive",
      });
      setActiveUploadType(null);
    },
  });

  const licenseMutation = createUploadMutation('license');

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'license' | 'cv') => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setActiveUploadType(type);
    } else {
      setSelectedFile(null);
      setActiveUploadType(null);
    }
  };

  const handleUpload = async (type: 'license' | 'cv') => {
    if (!selectedFile || activeUploadType !== type) return;
    try {
      const mutation = type === 'license' ? licenseMutation : null;
      if (!mutation) return;
      await mutation.mutateAsync(selectedFile);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="container mx-auto p-8">
      <Card>
        <CardContent className="pt-4">
          <Stepper>
            {categories?.map((category) => (
              <Step
                key={category.id}
                title={category.name}
                isActive={category.required}
                description={category.description || undefined}
              >
                {category.name === "Identification" && (
                  <div className="mt-1">
                    <Step
                      title="Driver's License"
                      isActive={true}
                    >
                      <div className="space-y-4">
                        <div className="flex items-center gap-4">
                          <div className="w-64">
                            <Input
                              id="license-file"
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png"
                              onChange={(e) => handleFileSelect(e, 'license')}
                              disabled={licenseMutation.isPending}
                            />
                          </div>
                          <Button
                            variant="outline"
                            onClick={() => handleUpload('license')}
                            disabled={!selectedFile || activeUploadType !== 'license' || licenseMutation.isPending}
                          >
                            {licenseMutation.isPending ? (
                              <>
                                <Upload className="h-4 w-4 mr-2 animate-spin" />
                                Uploading...
                              </>
                            ) : (
                              <>
                                <Upload className="h-4 w-4 mr-2" />
                                Upload
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </Step>
                  </div>
                )}
                {category.name === "Professional Experience" && (
                  <div className="mt-1">
                    <Step
                      title="CV"
                      isActive={true}
                    >
                      <div className="space-y-4">
                        <div className="flex items-center gap-4">
                          <div className="w-64">
                            <Input
                              id="cv-file"
                              type="file"
                              accept=".pdf,.docx"
                              onChange={(e) => handleFileSelect(e, 'cv')}
                              disabled={licenseMutation.isPending}
                            />
                          </div>
                          <Button
                            variant="outline"
                            onClick={() => handleUpload('cv')}
                            disabled={!selectedFile || activeUploadType !== 'cv' || licenseMutation.isPending}
                          >
                            {licenseMutation.isPending ? (
                              <>
                                <Upload className="h-4 w-4 mr-2 animate-spin" />
                                Uploading...
                              </>
                            ) : (
                              <>
                                <Upload className="h-4 w-4 mr-2" />
                                Upload
                              </>
                            )}
                          </Button>
                        </div>
                        { /*renderCVThumbnail()*/} {/*Removed as it's causing errors and not directly related to the intention*/}
                      </div>
                    </Step>
                  </div>
                )}
              </Step>
            ))}
          </Stepper>
        </CardContent>
      </Card>
    </div>
  );
}

export default Documents;