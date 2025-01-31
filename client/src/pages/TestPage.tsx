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
  const [pngThumbnail, setPngThumbnail] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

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
          setRenderError(null);

          // Load the PDF document
          const loadingTask = pdfjsLib.getDocument(cvData.url);
          const pdf = await loadingTask.promise;

          // Get the first page
          const page = await pdf.getPage(1);

          // Set canvas size to match the PDF page
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = canvasRef.current;
          const context = canvas.getContext('2d');

          if (context) {
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            // Render the PDF page
            const renderContext = {
              canvasContext: context,
              viewport: viewport,
              enableWebGL: true,
              renderInteractiveForms: false
            };

            try {
              await page.render(renderContext).promise;
            } catch (renderError) {
              console.error('Error during page render:', renderError);
              setRenderError('Failed to render PDF page');
            }
          }
        } catch (error) {
          console.error('Error rendering PDF:', error);
          setRenderError('Failed to load PDF document');
        }
      }
    };

    renderPDF();
  }, [cvData?.url]);

  useEffect(() => {
    const fetchThumbnail = async () => {
      try {
        const response = await fetch('/api/test-pdf-conversion');
        if (!response.ok) throw new Error('Failed to fetch thumbnail');
        const blob = await response.blob();
        setPngThumbnail(URL.createObjectURL(blob));
      } catch (error) {
        console.error('Error fetching thumbnail:', error);
      }
    };

    fetchThumbnail();
  }, []);

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">Document Thumbnails Test</h1>

      <div className="grid grid-cols-1 gap-8">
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

        {/* PDF First Page Preview */}
        <div>
          <h2 className="text-lg font-medium mb-2">CV First Page Preview (Client-side PDF.js)</h2>
          {cvLoading && <div className="p-4">Loading...</div>}
          {cvError && <div className="p-4 text-red-500">Error: {cvError.message}</div>}
          {renderError && <div className="p-4 text-red-500">Error: {renderError}</div>}
          {!cvLoading && !cvError && !cvData && (
            <div className="p-4 text-yellow-500">No CV document available</div>
          )}
          <canvas 
            ref={canvasRef}
            className="border border-gray-200 rounded-lg shadow-sm"
          />
        </div>

        {/* Server-generated PNG Thumbnail */}
        <div>
          <h2 className="text-lg font-medium mb-2">CV First Page (Server-generated PNG)</h2>
          {!pngThumbnail && <div className="p-4">Loading server-generated thumbnail...</div>}
          {pngThumbnail && (
            <img 
              src={pngThumbnail} 
              alt="CV First Page" 
              className="border border-gray-200 rounded-lg shadow-sm"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default TestPage;