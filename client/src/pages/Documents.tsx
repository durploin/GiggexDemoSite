import { FC, useState, useEffect } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { PdfThumbnail } from "@/components/PdfThumbnail";
import { DocumentPreview } from "@/components/DocumentPreview";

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
  uploaded_by: number;
}

interface DocumentThumbnailProps {
  document: Document;
}

const DocumentThumbnail: FC<DocumentThumbnailProps> = ({ document }) => {
  const [imageUrl, setImageUrl] = useState<string>('');

  useEffect(() => {
    const fetchUrl = async () => {
      try {
        const response = await fetch(`/api/documents/${document.id}/url`);
        if (!response.ok) throw new Error('Failed to get document URL');
        const data = await response.json();
        setImageUrl(data.url);
      } catch (error) {
        console.error('Error getting document URL:', error);
      }
    };

    fetchUrl();
  }, [document.id]);

  if (!imageUrl) {
    return <div>Loading...</div>;
  }

  return (
    <img
      src={imageUrl}
      alt="Document thumbnail"
      className="max-w-[200px] h-auto border rounded-md shadow-sm"
    />
  );
};

function Documents() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeUploadType, setActiveUploadType] = useState<'license' | 'cv' | null>(null);
  const [thumbnailDataUrl, setThumbnailDataUrl] = useState<string | null>(null);
  const [selectedFileUrl, setSelectedFileUrl] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: categories, isLoading } = useQuery<Category[]>({
    queryKey: ["/api/credential-categories"],
  });

  const { data: documents = [] } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
    refetchInterval: false,
  });

  useEffect(() => {
    // Create object URL for the selected file
    if (selectedFile) {
      const fileUrl = URL.createObjectURL(selectedFile);
      setSelectedFileUrl(fileUrl);
      return () => URL.revokeObjectURL(fileUrl);
    }
  }, [selectedFile]);

  const createUploadMutation = (type: 'license' | 'cv') => useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', type === 'license' ? 'driver_lic' : 'cv');
      formData.append('documentTypeId', type === 'license' ? '49' : '50');

      // Only append thumbnail for PDFs
      if (file.type === 'application/pdf' && thumbnailDataUrl) {
        const response = await fetch(thumbnailDataUrl);
        const blob = await response.blob();
        formData.append('thumbnail', blob, `${file.name.replace('.pdf', '')}_thumb.png`);
      }

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Document uploaded",
        description: `Your ${type === 'license' ? "driver's license" : "CV"} has been uploaded successfully.`,
      });
      setSelectedFile(null);
      setSelectedFileUrl(null);
      setActiveUploadType(null);
      setThumbnailDataUrl(null);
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
      setThumbnailDataUrl(null);
    } else {
      setSelectedFile(null);
      setSelectedFileUrl(null);
      setActiveUploadType(null);
      setThumbnailDataUrl(null);
    }
  };

  const handleThumbnailGenerated = (dataUrl: string) => {
    console.log("Thumbnail generated:", dataUrl.substring(0, 50) + "...");
    setThumbnailDataUrl(dataUrl);
  };

  const renderFileUpload = (type: 'license' | 'cv') => {
    const mutation = type === 'license' ? licenseMutation : cvMutation;
    const isPdf = selectedFile?.type === 'application/pdf';

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-64">
            <Input
              id={`${type}-file`}
              type="file"
              accept={type === 'license' ? ".pdf,.jpg,.jpeg,.png" : ".pdf,.docx"}
              onChange={(e) => handleFileSelect(e, type)}
              disabled={mutation.isPending}
            />
          </div>
          <Button
            variant="outline"
            onClick={() => selectedFile && handleUpload(type)}
            disabled={!selectedFile || activeUploadType !== type || mutation.isPending || (isPdf && !thumbnailDataUrl)}
          >
            {mutation.isPending ? (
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

        {/* Show thumbnail generation for PDFs */}
        {selectedFile && selectedFileUrl && isPdf && !thumbnailDataUrl && (
          <div className="mt-4">
            <div className="text-sm text-muted-foreground">Generating preview...</div>
            <PdfThumbnail
              url={selectedFileUrl}
              width={200}
              onThumbnailGenerated={handleThumbnailGenerated}
            />
          </div>
        )}

        {/* Show selected file preview */}
        {selectedFile && (
          <div className="mt-4">
            <DocumentPreview
              id={0}
              fileName={selectedFile.name}
              fileUrl={selectedFileUrl || ''}
              uploadedAt={new Date().toISOString()}
              status="pending"
              mimeType={selectedFile.type}
            />
          </div>
        )}

        {(type === 'license' ? getLicenseDocuments() : getCVDocuments()).map((doc) => (
          <DocumentPreview
            key={doc.id}
            id={doc.id}
            fileName={doc.file_name}
            fileUrl={doc.file_url}
            uploadedAt={doc.created_at}
            status={doc.verification_status}
            mimeType={doc.mime_type}
          />
        ))}
      </div>
    );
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
    return documents.filter(doc => doc.credential_id === 49);
  };

  const getCVDocuments = () => {
    return documents.filter(doc => doc.credential_id === 50);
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
                      {renderFileUpload('license')}
                    </Step>
                  </div>
                )}
                {category.name === "Professional Experience" && (
                  <div className="mt-1">
                    <Step
                      title="CV"
                      isActive={true}
                    >
                      {renderFileUpload('cv')}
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