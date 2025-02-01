import { useQuery } from "@tanstack/react-query";
import { DocumentPreview } from "@/components/DocumentPreview";

interface LicenseResponse {
  url: string;
  mimeType: string;
}

interface CVResponse {
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
}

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
  const { data: licenseData, isLoading: licenseLoading, error: licenseError } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
    queryFn: fetchLatestLicense,
  });

  const { data: cvData, isLoading: cvLoading, error: cvError } = useQuery<CVResponse>({
    queryKey: ["/api/documents/cv"],
    queryFn: fetchCVDocument,
  });

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Document Thumbnails Test</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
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

        {/* CV Document with Thumbnail */}
        <div>
          <h2 className="text-lg font-medium mb-2">CV Document</h2>
          {cvLoading && <div className="p-4">Loading...</div>}
          {cvError && <div className="p-4 text-red-500">Error: {cvError.message}</div>}
          {!cvLoading && !cvError && !cvData && (
            <div className="p-4 text-yellow-500">No CV document available</div>
          )}
          {cvData && (
            <DocumentPreview
              id={2}
              fileName="CV Document"
              fileUrl={cvData.thumbnailUrl || cvData.url} // Use thumbnail if available, fallback to original
              originalUrl={cvData.url} // Keep original URL for potential full-view
              uploadedAt={new Date().toISOString()}
              status="completed"
              mimeType={cvData.thumbnailUrl ? 'image/png' : cvData.mimeType} // Use PNG mime type for thumbnail
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default TestPage;