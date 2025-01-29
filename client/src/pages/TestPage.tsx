import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";

// Initialize PDF.js worker directly
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.js',
  import.meta.url,
).toString();

interface LicenseResponse {
  url: string;
  mimeType?: string;
}

function TestPage() {
  const [numPages, setNumPages] = useState<number>();
  const [pageNumber, setPageNumber] = useState(1);

  const { data, isLoading, error } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
  });

  if (isLoading) {
    return <div className="p-8">Loading...</div>;
  }

  if (error) {
    return <div className="p-8 text-red-500">Error loading document: {error instanceof Error ? error.message : 'Unknown error'}</div>;
  }

  if (!data?.url) {
    return <div className="p-8 text-yellow-500">No document available</div>;
  }

  const isPDF = data.mimeType === 'application/pdf';

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Test Page - Driver's License Display</h1>
      <div className="border rounded-lg p-4 bg-white">
        {isPDF ? (
          <Document
            file={data.url}
            onLoadSuccess={({ numPages }) => setNumPages(numPages)}
            onLoadError={(error) => {
              console.error('Error loading PDF:', error);
            }}
          >
            <Page pageNumber={pageNumber} />
          </Document>
        ) : (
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
        )}
        <div className="mt-4 text-sm text-gray-500">
          <p>MIME Type: {data.mimeType || 'Not specified'}</p>
          <p>URL starts with: {data.url.substring(0, 30)}...</p>
          {isPDF && numPages && (
            <p>PDF Pages: {numPages}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default TestPage;