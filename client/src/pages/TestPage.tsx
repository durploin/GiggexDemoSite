import { useQuery } from "@tanstack/react-query";

function TestPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/documents/latest-license"],
  });

  if (isLoading) {
    return <div className="p-8">Loading...</div>;
  }

  if (error) {
    return <div className="p-8 text-red-500">Error loading image</div>;
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Test Page - Driver's License Display</h1>
      {data?.url && (
        <div className="border rounded-lg p-4 bg-white">
          <img 
            src={data.url} 
            alt="Driver's License" 
            className="max-w-full h-auto"
          />
        </div>
      )}
    </div>
  );
}

export default TestPage;
