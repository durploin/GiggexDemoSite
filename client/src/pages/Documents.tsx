import { FC, useState, useEffect } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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
  const [isLicenseDialogOpen, setIsLicenseDialogOpen] = useState(false);
  const [isCVDialogOpen, setIsCVDialogOpen] = useState(false);
  const [cvPreviewUrl, setCvPreviewUrl] = useState<string | null>(null);
  const [licensePreviewUrl, setLicensePreviewUrl] = useState<string | null>(null);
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

  // Query specifically for CV document and its thumbnail
  const { data: cvDocument } = useQuery<{ url: string }>({
    queryKey: ["/api/documents/cv"],
    onSuccess: (data) => {
      if (data?.url) {
        setCvPreviewUrl(data.url);
      }
    },
    enabled: true // Always fetch the latest CV
  });

  const getDocumentPreviewUrl = async (documentId: string) => {
    try {
      console.log('Getting preview URL for document:', documentId);
      const response = await fetch(`/api/documents/${documentId}/url`);
      if (!response.ok) throw new Error('Failed to get document URL');
      const data = await response.json();
      console.log('Received preview URL:', data.url);
      return data.url;
    } catch (error) {
      console.error('Error getting document URL:', error);
      return null;
    }
  };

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

      const result = await response.json();
      console.log('Upload result:', result);

      if (result.documentId) {
        // Get the preview URL for the specific document
        const previewUrl = await getDocumentPreviewUrl(result.documentId);
        console.log(`${type} preview URL:`, previewUrl);

        if (previewUrl) {
          if (type === 'cv') {
            setCvPreviewUrl(previewUrl);
          } else {
            setLicensePreviewUrl(previewUrl);
          }
        }
      }

      return result;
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
      queryClient.invalidateQueries({ queryKey: ["/api/documents/cv"] });
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload document",
        variant: "destructive",
      });
      setActiveUploadType(null);
      if (activeUploadType === 'cv') {
        setCvPreviewUrl(null);
      } else {
        setLicensePreviewUrl(null);
      }
    },
  });

  const licenseMutation = createUploadMutation('license');
  const cvMutation = createUploadMutation('cv');

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'license' | 'cv') => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setActiveUploadType(type);
      // Clear the preview URLs when a new file is selected
      if (type === 'cv') {
        setCvPreviewUrl(null);
      } else {
        setLicensePreviewUrl(null);
      }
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

                        {licensePreviewUrl && (
                          <div className="mt-4">
                            <div className="border rounded-lg p-4 bg-white">
                              <div 
                                className="w-[200px] h-[280px] overflow-hidden cursor-pointer border-[3px] border-gray-100 rounded-md hover:border-gray-200 transition-colors"
                                onClick={() => setIsLicenseDialogOpen(true)}
                              >
                                <img 
                                  src={licensePreviewUrl} 
                                  alt="License thumbnail" 
                                  className="w-full object-cover object-top"
                                  style={{ height: '200px' }}
                                />
                              </div>
                            </div>

                            <Dialog open={isLicenseDialogOpen} onOpenChange={setIsLicenseDialogOpen}>
                              <DialogContent className="max-w-4xl">
                                <DialogHeader>
                                  <DialogTitle>License Preview</DialogTitle>
                                </DialogHeader>
                                <div className="overflow-y-auto max-h-[80vh]">
                                  <img 
                                    src={licensePreviewUrl} 
                                    alt="License preview" 
                                    className="w-full h-auto"
                                  />
                                </div>
                              </DialogContent>
                            </Dialog>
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

                        {cvPreviewUrl && (
                          <div className="mt-4">
                            <div className="border rounded-lg p-4 bg-white">
                              <div 
                                className="w-[200px] h-[280px] overflow-hidden cursor-pointer border-[3px] border-gray-100 rounded-md hover:border-gray-200 transition-colors"
                                onClick={() => setIsCVDialogOpen(true)}
                              >
                                <img 
                                  src={cvPreviewUrl} 
                                  alt="CV thumbnail" 
                                  className="w-full object-cover object-top"
                                  style={{ height: '200px' }}
                                />
                              </div>
                            </div>

                            <Dialog open={isCVDialogOpen} onOpenChange={setIsCVDialogOpen}>
                              <DialogContent className="max-w-4xl">
                                <DialogHeader>
                                  <DialogTitle>CV Preview</DialogTitle>
                                </DialogHeader>
                                <div className="overflow-y-auto max-h-[80vh]">
                                  <img 
                                    src={cvPreviewUrl} 
                                    alt="CV preview" 
                                    className="w-full h-auto"
                                  />
                                </div>
                              </DialogContent>
                            </Dialog>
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