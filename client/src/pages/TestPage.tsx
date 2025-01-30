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
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Test Page - License Thumbnail</h1>
      <div className="text-sm text-gray-500 mb-4">
        Displaying driver's license thumbnail
      </div>

      {isLoading && <div className="p-4">Loading...</div>}
      {error && <div className="p-4 text-red-500">Error: {error.message}</div>}
      {!isLoading && !error && !data?.url && (
        <div className="p-4 text-yellow-500">No license image available</div>
      )}
      {data?.url && (
        <div className="inline-block border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow">
          <div className="w-48 h-48 relative p-2 flex items-center justify-center bg-white">
            <img
              src={data.url}
              alt="License Thumbnail"
              className="max-w-full max-h-full object-contain"
              onError={(e) => {
                console.error("Image loading failed");
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
          <div className="p-2 bg-gray-50 text-xs text-gray-600">
            <p>MIME Type: {data.mimeType}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default TestPage;