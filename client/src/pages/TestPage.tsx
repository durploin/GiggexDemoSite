import { useQuery } from "@tanstack/react-query";

interface LicenseResponse {
  url: string;
  mimeType?: string;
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
      {isLoading && <div className="p-8">Loading...</div>}
      {error && <div className="p-8 text-red-500">Error: {error.message}</div>}
      {!isLoading && !error && !data?.url && (
        <div className="p-8 text-yellow-500">No license image available</div>
      )}
      {data?.url && (
        <div className="p-4">
          <img
            src={`${data.url}&timestamp=${new Date().getTime()}`}
            alt="Driver's License"
            className="max-w-full h-auto border"
            onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
          />
          <div className="mt-4 text-sm text-gray-500">
            <p>MIME Type: {data.mimeType || "Not specified"}</p>
            <p>URL starts with: {data.url.substring(0, 30)}...</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default TestPage;
