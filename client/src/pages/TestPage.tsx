import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import * as pdfjsLib from 'pdfjs-dist';

function TestPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [licenseUrl, setLicenseUrl] = useState<string | null>(null);
  const [licenseError, setLicenseError] = useState<Error | null>(null);

  // License Image Loading
  useEffect(() => {
    const fetchLicenseDocument = async () => {
      try {
        const response = await fetch('/api/documents/latest-license', {
          credentials: 'include'
        });

        if (!response.ok) {
          throw new Error('Failed to fetch license');
        }

        const data = await response.json();
        setLicenseUrl(data.url);
      } catch (error) {
        console.error('Error fetching license:', error);
        setLicenseError(error instanceof Error ? error : new Error('Failed to fetch license'));
      }
    };

    fetchLicenseDocument();
  }, []);

  // PDF Preview functionality
  useEffect(() => {
    const renderPDF = async () => {
      if (canvasRef.current) {
        try {
          const pdf = await pdfjsLib.getDocument('/attached_assets/Rude-1.pdf').promise;
          const page = await pdf.getPage(1);
          const viewport = page.getViewport({ scale: 1.0 });
          const canvas = canvasRef.current;
          const context = canvas.getContext('2d');

          if (context) {
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({
              canvasContext: context,
              viewport: viewport
            }).promise;

            // Convert canvas to PNG
            const pngData = canvas.toDataURL('image/png');
            setPngUrl(pngData);
          }
        } catch (error) {
          console.error('Error rendering PDF:', error);
        }
      }
    };

    renderPDF();
  }, []);

  // Upload mutation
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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    } else {
      setSelectedFile(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    try {
      await uploadMutation.mutateAsync(selectedFile);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Document Tests</h1>

      <div className="grid grid-cols-1 gap-8">
        {/* License Image Thumbnail */}
        <div>
          <h2 className="text-lg font-medium mb-2">License Image</h2>
          {licenseError ? (
            <div className="text-sm text-red-500">
              Failed to load license: {licenseError.message}
            </div>
          ) : licenseUrl ? (
            <img
              src={licenseUrl}
              alt="Driver's License"
              className="max-w-md border rounded shadow-sm"
            />
          ) : (
            <div className="animate-pulse bg-gray-200 h-48 w-80 rounded" />
          )}
        </div>

        {/* PDF Upload Section */}
        <div className="space-y-4">
          <h2 className="text-lg font-medium mb-2">PDF Upload Test</h2>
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
        </div>

        {/* PDF Preview Section */}
        <div>
          <h2 className="text-lg font-medium mb-2">PDF First Page Preview</h2>
          <canvas ref={canvasRef} style={{ display: 'none' }} />
          {pngUrl && (
            <img 
              src={pngUrl} 
              alt="First page" 
              className="border border-gray-200 rounded-lg shadow-sm"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default TestPage;