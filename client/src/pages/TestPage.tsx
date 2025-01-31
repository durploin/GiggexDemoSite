import { useQuery } from "@tanstack/react-query";
import { DocumentPreview } from "@/components/DocumentPreview";
import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

// Set worker path for pdf.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: licenseData, isLoading: licenseLoading, error: licenseError } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
    queryFn: fetchLatestLicense,
  });

  const { data: cvData, isLoading: cvLoading, error: cvError } = useQuery<CVResponse>({
    queryKey: ["/api/documents/cv"],
    queryFn: fetchCVDocument,
  });

  useEffect(() => {
    const renderPDF = async () => {
      if (cvData?.url && canvasRef.current) {
        try {
          setError(null);
          // Fetch the PDF from Azure
          const pdf = await pdfjsLib.getDocument(cvData.url).promise;

          // Get the first page
          const page = await pdf.getPage(1);

          // Set canvas size for a reasonable thumbnail size
          const viewport = page.getViewport({ scale: 0.5 }); // Reduced scale for thumbnail
          const canvas = canvasRef.current;
          const context = canvas.getContext('2d');

          if (context) {
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            // Render the PDF page
            await page.render({
              canvasContext: context,
              viewport: viewport
            }).promise;

            // Convert canvas to PNG
            try {
              const thumbnailDataUrl = canvas.toDataURL('image/png');
              setThumbnailUrl(thumbnailDataUrl);
            } catch (e) {
              console.error('Error converting to PNG:', e);
              setError('Failed to create thumbnail');
            }
          }
        } catch (error) {
          console.error('Error rendering PDF:', error);
          setError('Failed to render PDF');
        }
      }
    };

    renderPDF();
  }, [cvData?.url]);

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

        {/* PDF First Page Preview and Thumbnail */}
        <div>
          <h2 className="text-lg font-medium mb-2">CV First Page Preview</h2>
          {cvLoading && <div className="p-4">Loading...</div>}
          {cvError && <div className="p-4 text-red-500">Error: {cvError.message}</div>}
          {error && <div className="p-4 text-red-500">Error: {error}</div>}

          <div className="space-y-4">
            {/* Original Canvas Render */}
            <div>
              <h3 className="text-sm font-medium mb-2">Original PDF Page</h3>
              <canvas 
                ref={canvasRef}
                className="border border-gray-200 rounded-lg shadow-sm max-w-full"
              />
            </div>

            {/* Generated Thumbnail */}
            {thumbnailUrl && (
              <div>
                <h3 className="text-sm font-medium mb-2">Generated Thumbnail</h3>
                <img 
                  src={thumbnailUrl} 
                  alt="PDF Thumbnail"
                  className="border border-gray-200 rounded-lg shadow-sm max-w-[200px]"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TestPage;