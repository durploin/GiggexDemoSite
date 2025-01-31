import { useQuery } from "@tanstack/react-query";
import { DocumentPreview } from "@/components/DocumentPreview";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface LicenseResponse {
  url: string;
  mimeType: string;
}

const fetchLatestLicense = async (): Promise<LicenseResponse> => {
  const response = await fetch("/api/documents/latest-license");
  if (!response.ok) throw new Error("Failed to fetch latest license");
  return response.json();
};

function TestPage() {
  const { toast } = useToast();
  const { data: licenseData, isLoading: licenseLoading, error: licenseError } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
    queryFn: fetchLatestLicense,
  });

  const handleConvertPDF = async () => {
    try {
      const response = await fetch('/api/test/convert-pdf', {
        method: 'POST',
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      toast({
        title: "Success",
        description: "PDF converted to PNG and stored in Azure"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to convert PDF",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Document Thumbnails Test</h1>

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

        {/* PDF to PNG Conversion Test */}
        <div>
          <h2 className="text-lg font-medium mb-2">PDF to PNG Conversion Test</h2>
          <Button onClick={handleConvertPDF}>Convert Test PDF to PNG</Button>
          <p className="mt-2 text-sm text-muted-foreground">
            This will convert '3/cv_2025-01-31/170_WJM updated CV.pdf' to PNG and store it in Azure
          </p>
        </div>
      </div>
    </div>
  );
}

export default TestPage;