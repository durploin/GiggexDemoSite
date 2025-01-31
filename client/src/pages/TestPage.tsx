import { useQuery } from "@tanstack/react-query";
import { DocumentPreview } from "@/components/DocumentPreview";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { useEffect, useRef } from 'react';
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

interface PDFThumbnailResponse {
  thumbnailUrl: string;
  originalPdfUrl: string;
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

const fetchPDFThumbnail = async (): Promise<PDFThumbnailResponse> => {
  const response = await fetch("/api/documents/pdf-thumbnail");
  if (!response.ok) throw new Error("Failed to fetch PDF thumbnail");
  return response.json();
};

function TestPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { data: licenseData, isLoading: licenseLoading, error: licenseError } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
    queryFn: fetchLatestLicense,
  });

  const { data: cvData, isLoading: cvLoading, error: cvError } = useQuery<CVResponse>({
    queryKey: ["/api/documents/cv"],
    queryFn: fetchCVDocument,
  });

  const { data: thumbnailData, isLoading: thumbnailLoading, error: thumbnailError } = useQuery<PDFThumbnailResponse>({
    queryKey: ["/api/documents/pdf-thumbnail"],
    queryFn: fetchPDFThumbnail,
  });

  useEffect(() => {
    const renderPDF = async () => {
      if (cvData?.url && canvasRef.current) {
        try {
          const pdf = await pdfjsLib.getDocument(cvData.url).promise;
          const page = await pdf.getPage(1);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = canvasRef.current;
          const context = canvas.getContext('2d');

          if (context) {
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({
              canvasContext: context,
              viewport: viewport
            }).promise;
          }
        } catch (error) {
          console.error('Error rendering PDF:', error);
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

        {/* PDF First Page Preview */}
        <div>
          <h2 className="text-lg font-medium mb-2">CV First Page Preview</h2>
          {cvLoading && <div className="p-4">Loading...</div>}
          {cvError && <div className="p-4 text-red-500">Error: {cvError.message}</div>}
          {!cvLoading && !cvError && !cvData && (
            <div className="p-4 text-yellow-500">No CV document available</div>
          )}
          <canvas
            ref={canvasRef}
            className="border border-gray-200 rounded-lg shadow-sm"
          />
        </div>

        {/* PDF Thumbnail Preview */}
        <Card className="p-4">
          <h2 className="text-lg font-medium mb-4">PDF First Page Preview (PNG)</h2>
          {thumbnailLoading && (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          )}
          {thumbnailError && (
            <div className="p-4 text-red-500">
              Error: {thumbnailError instanceof Error ? thumbnailError.message : "Failed to load thumbnail"}
            </div>
          )}
          {thumbnailData && (
            <div className="space-y-4">
              <DocumentPreview
                id={2}
                fileName="Test PDF Thumbnail"
                fileUrl={thumbnailData.thumbnailUrl}
                uploadedAt={new Date().toISOString()}
                status="completed"
                mimeType="image/png"
              />
              <div className="mt-4 text-sm text-muted-foreground">
                <p>Original PDF URL: {thumbnailData.originalPdfUrl}</p>
                <p>Thumbnail URL: {thumbnailData.thumbnailUrl}</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default TestPage;