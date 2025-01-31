import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { DocumentPreview } from "@/components/DocumentPreview";
import { useEffect, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

// Set worker path for pdf.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface LicenseResponse {
  url: string;
  mimeType: string;
}

interface CVResponse {
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
}

// Define fetch functions before the component
const fetchLatestLicense = async (): Promise<LicenseResponse> => {
  const response = await fetch("/api/documents/latest-license");
  if (!response.ok) throw new Error("Failed to fetch latest license");
  return response.json();
};

const fetchCVDocument = async (): Promise<CVResponse> => {
  const response = await fetch("/api/documents/cv");
  if (!response.ok) throw new Error("Failed to fetch CV");
  return response.json();
};

function TestPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pngDataUrl, setPngDataUrl] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      // Convert selected PDF file to PNG preview
      renderPDFPreview(file);
    } else {
      setSelectedFile(null);
      setPngDataUrl(null);
    }
  };

  const renderPDFPreview = async (file: File) => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1.5 });

      if (canvasRef.current) {
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');

        if (context) {
          canvas.height = viewport.height;
          canvas.width = viewport.width;

          await page.render({
            canvasContext: context,
            viewport: viewport
          }).promise;

          // Convert canvas to PNG data URL
          const pngData = canvas.toDataURL('image/png');
          setPngDataUrl(pngData);
        }
      }
    } catch (error) {
      console.error('Error rendering PDF preview:', error);
      toast({
        title: "Preview failed",
        description: "Failed to generate PDF preview",
        variant: "destructive",
      });
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', 'cv');
      formData.append('documentTypeId', '50');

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
        description: "Your PDF has been uploaded successfully.",
      });
      setSelectedFile(null);
      const fileInput = document.querySelector('input#pdf-file') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      queryClient.invalidateQueries({ queryKey: ["/api/documents/cv"] });
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload document",
        variant: "destructive",
      });
    },
  });

  const handleUpload = async () => {
    if (!selectedFile) return;
    try {
      await uploadMutation.mutateAsync(selectedFile);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  const { data: licenseData, isLoading: licenseLoading, error: licenseError } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
    queryFn: fetchLatestLicense,
  });

  const { data: cvData, isLoading: cvLoading, error: cvError } = useQuery<CVResponse>({
    queryKey: ["/api/documents/cv"],
    queryFn: fetchCVDocument,
  });

  useEffect(() => {
    const renderPDF = async () => {
      if (cvData?.url && canvasRef.current) {
        try {
          const pdf = await pdfjsLib.getDocument(cvData?.url).promise;
          const page = await pdf.getPage(1);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = canvasRef.current;
          const context = canvas.getContext('2d');

          if (context) {
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({
              canvasContext: context,
              viewport: viewport
            }).promise;
          }
        } catch (error) {
          console.error('Error rendering PDF:', error);
        }
      }
    };

    renderPDF();
  }, [cvData?.url]);

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Document Preview Test</h1>

      <div className="grid grid-cols-1 gap-8">
        {/* License Image Thumbnail */}
        <div>
          <h2 className="text-lg font-medium mb-2">License Image</h2>
          {licenseLoading && <div className="p-4">Loading...</div>}
          {licenseError && <div className="p-4 text-red-500">Error: {licenseError.message}</div>}
          {!licenseLoading && !licenseError && !licenseData?.url && (
            <div className="p-4 text-yellow-500">No license image available</div>
          )}
          {licenseData?.url && (
            <DocumentPreview
              id={1}
              fileName="Driver's License"
              fileUrl={licenseData.url}
              uploadedAt={new Date().toISOString()}
              status="completed"
              mimeType={licenseData.mimeType}
            />
          )}
        </div>

        {/* PDF Upload Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-64">
              <Input
                id="pdf-file"
                type="file"
                accept=".pdf"
                onChange={handleFileSelect}
                disabled={uploadMutation.isPending}
              />
            </div>
            <Button
              variant="outline"
              onClick={handleUpload}
              disabled={!selectedFile || uploadMutation.isPending}
            >
              {uploadMutation.isPending ? (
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

          {/* PDF Preview Section */}
          <div>
            <h2 className="text-lg font-medium mb-2">PDF Preview</h2>
            <div className="space-y-4">
              {/* Hidden canvas for rendering */}
              <canvas
                ref={canvasRef}
                style={{ display: 'none' }}
              />

              {/* PNG Preview */}
              {pngDataUrl && (
                <div className="border rounded-lg p-4">
                  <h3 className="text-sm font-medium mb-2">PNG Preview:</h3>
                  <img 
                    src={pngDataUrl}
                    alt="PDF Preview"
                    className="max-w-full h-auto border rounded shadow-sm"
                  />
                </div>
              )}

              {/* CV Preview */}
              <div>
                <h2 className="text-lg font-medium mb-2">CV Preview</h2>
                {cvLoading && <div className="p-4">Loading...</div>}
                {cvError && <div className="p-4 text-red-500">Error: {cvError.message}</div>}
                {!cvLoading && !cvError && !cvData && (
                  <div className="p-4 text-yellow-500">No CV document available</div>
                )}
                {cvData && <DocumentPreview id={2} fileName="CV" fileUrl={cvData.url} uploadedAt={new Date().toISOString()} status="completed" mimeType={cvData.mimeType}/>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TestPage;