import { useQuery } from "@tanstack/react-query";
import { DocumentPreview } from "@/components/DocumentPreview";
import { useState } from 'react';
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

  const generateThumbnail = async (pdfUrl: string) => {
    try {
      setError(null);

      // Create temporary canvas
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Failed to get canvas context');
      }

      // Load PDF
      const pdf = await pdfjsLib.getDocument(pdfUrl).promise;
      const page = await pdf.getPage(1);

      // Set canvas size for thumbnail (scaled down)
      const viewport = page.getViewport({ scale: 0.5 });
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      // Render PDF page to canvas
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;

      // Convert to PNG
      try {
        const thumbnailDataUrl = canvas.toDataURL('image/png');
        setThumbnailUrl(thumbnailDataUrl);
      } catch (e) {
        console.error('Error converting to PNG:', e);
        setError('Failed to create thumbnail');
      }

    } catch (error) {
      console.error('Error generating thumbnail:', error);
      setError('Failed to render PDF');
    }
  };

  // Generate thumbnail when PDF URL is available
  if (cvData?.url && !thumbnailUrl && !error) {
    generateThumbnail(cvData.url);
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF Thumbnail Test</h1>

      <div className="space-y-4">
        {/* License Image Section */}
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

        {/* PDF Thumbnail Test Section */}
        <div>
          <h2 className="text-lg font-medium mb-2">CV First Page Thumbnail</h2>
          {cvLoading && <div className="p-4">Loading PDF...</div>}
          {cvError && <div className="p-4 text-red-500">Error: {cvError.message}</div>}
          {error && <div className="p-4 text-red-500">Error: {error}</div>}

          {thumbnailUrl && (
            <div>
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
  );
}

export default TestPage;