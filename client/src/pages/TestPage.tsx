import { useQuery } from "@tanstack/react-query";

function TestPage() {
  const { data: imageUrl, isLoading, error } = useQuery({
    queryKey: ['pdf-first-page'],
    queryFn: async () => {
      const response = await fetch('/api/pdf/first-page');
      if (!response.ok) throw new Error('Failed to convert PDF');
      const blob = await response.blob();
      return URL.createObjectURL(blob);
    }
  });

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF First Page Test</h1>

      <div className="grid grid-cols-1 gap-8">
        <div>
          <h2 className="text-lg font-medium mb-2">PDF First Page</h2>
          {isLoading && <div className="p-4">Converting PDF...</div>}
          {error && (
            <div className="p-4 text-red-500">
              Error: {error instanceof Error ? error.message : 'Failed to convert PDF'}
            </div>
          )}
          {imageUrl && (
            <img 
              src={imageUrl}
              alt="First page of PDF"
              className="max-w-full h-auto border rounded-md shadow-sm"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default TestPage;