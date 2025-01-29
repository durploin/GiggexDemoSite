import { useQuery } from "@tanstack/react-query";

interface LicenseResponse {
  url: string;
  mimeType?: string;
}

function TestPage() {
  const { data, isLoading, error } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
  });

  if (isLoading) {
    return <div className="p-8">Loading...</div>;
  }

  if (error) {
    return <div className="p-8 text-red-500">Error loading image: {error instanceof Error ? error.message : 'Unknown error'}</div>;
  }

  if (!data?.url) {
    return <div className="p-8 text-yellow-500">No license image available</div>;
  }

  // If the URL doesn't start with data:, prepend the proper data URL format
  const imageUrl = data.url.startsWith('data:') 
    ? data.url 
    : `data:${data.mimeType || 'application/octet-stream'};base64,${data.url}`;

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Test Page - Driver's License Display</h1>
      <div className="border rounded-lg p-4 bg-white">
        <img 
          src={imageUrl} 
          alt="Driver's License" 
          className="max-w-full h-auto"
          onError={(e) => {
            console.error('Image loading error');
            const target = e.target as HTMLImageElement;
            target.style.display = 'none';
          }}
        />
        <div className="mt-4 text-sm text-gray-500">
          {/* Display debug info */}
          <p>MIME Type: {data.mimeType || 'Not specified'}</p>
          <p>URL starts with: {data.url.substring(0, 30)}...</p>
        </div>
      </div>
    </div>
  );
}

export default TestPage;