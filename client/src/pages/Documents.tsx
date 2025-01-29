import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import DocumentPreview from "@/components/DocumentPreview";

interface Category {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
}

interface Document {
  id: number;
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
  status: string;
  mimeType: string;
  documentTypeId: number;
}

function Documents() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeUploadType, setActiveUploadType] = useState<'license' | 'cv' | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: categories, isLoading } = useQuery<Category[]>({
    queryKey: ["/api/credential-categories"],
  });

  const { data: documents = [], onSuccess } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
    onSuccess: (data) => {
      console.log("Fetched documents:", data);
    }
  });

  const createUploadMutation = (type: 'license' | 'cv') => useMutation({
    mutationFn: async (file: File) => {
      console.log(`Starting ${type} upload...`);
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

      const result = await response.json();
      console.log(`Upload response for ${type}:`, result);
      return result;
    },
    onSuccess: () => {
      toast({
        title: "Document uploaded",
        description: `Your ${type === 'license' ? "driver's license" : "CV"} has been uploaded successfully.`,
      });
      setSelectedFile(null);
      setActiveUploadType(null);
      const fileInput = document.querySelector(`input#${type}-file`) as HTMLInputElement;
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
  const cvMutation = createUploadMutation('cv');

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
      const mutation = type === 'license' ? licenseMutation : cvMutation;
      await mutation.mutateAsync(selectedFile);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  const getLicenseDocuments = () => {
    const docs = documents.filter(doc => doc.documentTypeId === 49);
    console.log('License documents:', docs);
    return docs;
  };

  const getCVDocuments = () => {
    const docs = documents.filter(doc => doc.documentTypeId === 50);
    console.log('CV documents:', docs);
    return docs;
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
                              accept=".pdf,.docx,.jpg,.jpeg,.png"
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
                        {getLicenseDocuments().length > 0 && (
                          <div className="mt-4">
                            <img 
                              src={getLicenseDocuments()[0].fileUrl} 
                              alt="License thumbnail"
                              className="max-w-[200px] h-auto border rounded-md shadow-sm"
                            />
                          </div>
                        )}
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
                              disabled={cvMutation.isPending}
                            />
                          </div>
                          <Button
                            variant="outline"
                            onClick={() => handleUpload('cv')}
                            disabled={!selectedFile || activeUploadType !== 'cv' || cvMutation.isPending}
                          >
                            {cvMutation.isPending ? (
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
                        {getCVDocuments().length > 0 && (
                          <div className="mt-4">
                            <img 
                              src={getCVDocuments()[0].fileUrl} 
                              alt="CV thumbnail"
                              className="max-w-[200px] h-auto border rounded-md shadow-sm"
                            />
                          </div>
                        )}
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