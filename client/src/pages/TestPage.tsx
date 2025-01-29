import { useQuery } from "@tanstack/react-query";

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
  const { data, isLoading, error } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
    queryFn: fetchLatestLicense,
  });

  return (
    <div className="container mx-auto p-8 border rounded-lg bg-white">
      <h1 className="text-2xl font-bold mb-4">Test Page - Driver's License Display</h1>
      <div className="text-sm text-gray-500 mb-4">
        Displaying driver's license (dl7.png) using SAS URL
      </div>

      {isLoading && <div className="p-8">Loading...</div>}
      {error && <div className="p-8 text-red-500">Error: {error.message}</div>}
      {!isLoading && !error && !data?.url && (
        <div className="p-8 text-yellow-500">No license image available</div>
      )}
      {data?.url && (
        <div className="p-4">
          <div className="border rounded-lg overflow-hidden">
            <img
              src={data.url}
              alt="Driver's License (dl7.png)"
              className="max-w-full h-auto"
              onError={(e) => {
                console.error("Image loading failed");
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
          <div className="mt-4 text-sm text-gray-500">
            <p>MIME Type: {data.mimeType}</p>
            <p>File: dl7.png</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default TestPage;