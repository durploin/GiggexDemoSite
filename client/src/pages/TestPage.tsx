import { useQuery } from "@tanstack/react-query";
import { DocumentPreview } from "@/components/DocumentPreview";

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
  const { data: licenseData, isLoading: licenseLoading, error: licenseError } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
    queryFn: fetchLatestLicense,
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

        {/* CV PDF Thumbnail - Using pre-generated thumbnail */}
        <div>
          <h2 className="text-lg font-medium mb-2">CV Document</h2>
          <DocumentPreview
            id={2}
            fileName="Example CV.pdf"
            fileUrl="/attached_assets/cv_thumbnail.png" // Using the pre-generated thumbnail
            uploadedAt={new Date().toISOString()}
            status="completed"
            mimeType="image/png" // Changed to image/png since we're using a thumbnail
          />
        </div>
      </div>
    </div>
  );
}

export default TestPage;