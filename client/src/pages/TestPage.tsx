import { useQuery } from "@tanstack/react-query";
import { DocumentPreview } from "@/components/DocumentPreview";
import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';

interface LicenseResponse {
  url: string;
  mimeType: string;
}

interface CVResponse {
  url: string;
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
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const { data: licenseData, isLoading: licenseLoading, error: licenseError } = useQuery<LicenseResponse>({
    queryKey: ["/api/documents/latest-license"],
    queryFn: fetchLatestLicense,
  });

  const { data: cvData, isLoading: cvLoading, error: cvError } = useQuery<CVResponse>({
    queryKey: ["/api/documents/cv"],
    queryFn: fetchCVDocument,
  });

  function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages);
    setPdfError(null);
  }

  function onDocumentLoadError(error: Error) {
    console.error('Error loading PDF:', error);
    setPdfError(error.message);
  }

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
          <h2 className="text-lg font-medium mb-2">CV First Page Preview</h2>
          {cvLoading && <div className="p-4">Loading...</div>}
          {cvError && <div className="p-4 text-red-500">Error: {cvError.message}</div>}
          {pdfError && <div className="p-4 text-red-500">PDF Error: {pdfError}</div>}
          {!cvLoading && !cvError && !cvData && (
            <div className="p-4 text-yellow-500">No CV document available</div>
          )}
          {cvData?.url && (
            <div className="border border-gray-200 rounded-lg shadow-sm">
              <Document
                file={cvData.url}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                loading={<div className="p-4">Loading PDF...</div>}
                error={<div className="p-4 text-red-500">Failed to load PDF</div>}
                options={{
                  cMapUrl: 'https://unpkg.com/pdfjs-dist@3.4.120/cmaps/',
                  cMapPacked: true,
                  standardFontDataUrl: 'https://unpkg.com/pdfjs-dist@3.4.120/standard_fonts/'
                }}
              >
                <Page 
                  pageNumber={pageNumber} 
                  width={600}
                  renderAnnotationLayer={false}
                  renderTextLayer={false}
                />
              </Document>
              {numPages && (
                <div className="p-2 text-center text-sm text-gray-600">
                  Page {pageNumber} of {numPages}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default TestPage;