import { useQuery } from "@tanstack/react-query";

interface LicenseResponse {
  url: string;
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

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Test Page - Driver's License Display</h1>
      <div className="border rounded-lg p-4 bg-white">
        <img 
          src={data.url} 
          alt="Driver's License" 
          className="max-w-full h-auto"
          onError={(e) => {
            console.error('Image loading error');
            const target = e.target as HTMLImageElement;
            target.style.display = 'none';
          }}
        />
      </div>
    </div>
  );
}

export default TestPage;