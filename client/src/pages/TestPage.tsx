import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { DocumentPreview } from "@/components/DocumentPreview";

interface LicenseResponse {
  url: string;
  mimeType: string;
}

// Define fetch functions before the component
const fetchLatestLicense = async (): Promise<LicenseResponse> => {
  const response = await fetch("/api/documents/latest-license");
  if (!response.ok) throw new Error("Failed to fetch latest license");
  return response.json();
};

function TestPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    } else {
      setSelectedFile(null);
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', 'driver_license');
      formData.append('documentTypeId', '161');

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
        description: "Your license has been uploaded successfully.",
      });
      setSelectedFile(null);
      const fileInput = document.querySelector('input#license-file') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      queryClient.invalidateQueries({ queryKey: ["/api/documents/latest-license"] });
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

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Document Preview Test</h1>

      <div className="grid grid-cols-1 gap-8">
        {/* License Image Upload and Preview */}
        <div>
          <h2 className="text-lg font-medium mb-2">License Image</h2>
          <div className="flex items-center gap-4 mb-4">
            <div className="w-64">
              <Input
                id="license-file"
                type="file"
                accept="image/*,.pdf"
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
      </div>
    </div>
  );
}

export default TestPage;