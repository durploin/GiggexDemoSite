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

type DocumentType = 'license' | 'passport' | 'state_id' | 'military_id' | 'cv';

function Documents() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeUploadType, setActiveUploadType] = useState<DocumentType | null>(null);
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

  const getDocumentTypeId = (type: DocumentType): number => {
    switch(type) {
      case 'license': return 49;
      case 'passport': return 51;
      case 'state_id': return 52;
      case 'military_id': return 53;
      case 'cv': return 50;
      default: return 49;
    }
  };

  const getDocumentTypeCode = (type: DocumentType): string => {
    switch(type) {
      case 'license': return 'driver_lic';
      case 'passport': return 'passport';
      case 'state_id': return 'state_id';
      case 'military_id': return 'military_id';
      case 'cv': return 'cv';
      default: return 'driver_lic';
    }
  };

  const createUploadMutation = (type: DocumentType) => useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', getDocumentTypeCode(type));
      formData.append('documentTypeId', getDocumentTypeId(type).toString());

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
        description: `Your ${type.replace('_', ' ')} has been uploaded successfully.`,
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

  const mutations = {
    license: createUploadMutation('license'),
    passport: createUploadMutation('passport'),
    state_id: createUploadMutation('state_id'),
    military_id: createUploadMutation('military_id'),
    cv: createUploadMutation('cv')
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: DocumentType) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setActiveUploadType(type);
    } else {
      setSelectedFile(null);
      setActiveUploadType(null);
    }
  };

  const handleUpload = async (type: DocumentType) => {
    if (!selectedFile || activeUploadType !== type) return;
    try {
      const mutation = mutations[type];
      await mutation.mutateAsync(selectedFile);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  const renderUploadComponent = (type: DocumentType, title: string) => (
    <Step
      title={title}
      isActive={true}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-64">
            <Input
              id={`${type}-file`}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => handleFileSelect(e, type)}
              disabled={mutations[type].isPending}
            />
          </div>
          <Button
            variant="outline"
            onClick={() => handleUpload(type)}
            disabled={!selectedFile || activeUploadType !== type || mutations[type].isPending}
          >
            {mutations[type].isPending ? (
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
  );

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
                  <div className="mt-1 space-y-4">
                    {renderUploadComponent('license', "Driver's License")}
                    {renderUploadComponent('passport', "Passport")}
                    {renderUploadComponent('state_id', "State ID")}
                    {renderUploadComponent('military_id', "Military ID")}
                  </div>
                )}
                {category.name === "Professional Experience" && (
                  <div className="mt-1">
                    {renderUploadComponent('cv', "CV")}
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