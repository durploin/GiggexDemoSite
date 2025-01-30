import { FC, useState, useEffect, useRef } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import * as pdfjs from 'pdfjs-dist';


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
  const [pdfThumbnail, setPdfThumbnail] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const fetchUrl = async () => {
      try {
        const response = await fetch(`/api/documents/${document.id}/url`);
        if (!response.ok) throw new Error('Failed to get document URL');
        const data = await response.json();
        setImageUrl(data.url);

        // If it's a PDF, generate and upload thumbnail
        if (document.mime_type === 'application/pdf' && data.url) {
          const pdf = await pdfjs.getDocument(data.url).promise;
          const page = await pdf.getPage(1);

          const canvas = canvasRef.current;
          if (!canvas) return;

          const scale = 0.5;
          const viewport = page.getViewport({ scale });
          canvas.width = viewport.width;
          canvas.height = viewport.height;

          const context = canvas.getContext('2d');
          if (!context) return;

          await page.render({
            canvasContext: context,
            viewport
          }).promise;

          // Convert canvas to blob
          const blob = await new Promise<Blob>((resolve) => {
            canvas.toBlob((blob) => resolve(blob!), 'image/png');
          });

          // Create FormData with the thumbnail
          const formData = new FormData();
          formData.append('file', blob, `${document.file_name.replace('.pdf', '')}_thumb.png`);
          formData.append('documentTypeId', document.credential_id.toString());
          formData.append('documentType', 'cv');

          // Upload the thumbnail
          const uploadResponse = await fetch('/api/documents/upload', {
            method: 'POST',
            body: formData,
            credentials: 'include'
          });

          if (uploadResponse.ok) {
            // Invalidate documents query to refresh the list
            queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
          }
        }
      } catch (error) {
        console.error('Error getting document URL:', error);
      }
    };

    fetchUrl();
  }, [document.id, document.mime_type, document.file_name, document.credential_id, queryClient]);

  if (!imageUrl) {
    return <div>Loading...</div>;
  }

  return (
    <>
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <img
        src={imageUrl}
        alt="Document thumbnail"
        className="max-w-[200px] h-auto border rounded-md shadow-sm"
      />
    </>
  );
};

function Documents() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeUploadType, setActiveUploadType] = useState<'license' | 'cv' | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: categories, isLoading } = useQuery<Category[]>({
    queryKey: ["/api/credential-categories"],
  });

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

      const result = await response.json();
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
                            <DocumentThumbnail document={getLicenseDocuments()[0]} />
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
                            <DocumentThumbnail document={getCVDocuments()[0]} />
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