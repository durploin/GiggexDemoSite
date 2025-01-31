import { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';

// Ensure worker version matches the installed package version
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

function TestPage() {
  const [numPages, setNumPages] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages);
    setError(null);
  }

  function onDocumentLoadError(error: Error) {
    console.error('PDF loading error:', error);
    setError(`Failed to load PDF: ${error.message}`);
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF Preview Test</h1>

      <div className="mt-4 max-w-2xl mx-auto">
        <Document
          file="/attached_assets/Rude-1.pdf"
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={onDocumentLoadError}
          className="border border-gray-200 rounded-lg shadow-sm"
        >
          {numPages && (
            <Page 
              pageNumber={1} 
              width={600}
              className="mx-auto"
              renderTextLayer={false}
              renderAnnotationLayer={false}
            />
          )}
        </Document>

        {error && (
          <div className="mt-4 p-4 border border-red-200 bg-red-50 text-red-600 rounded-md">
            {error}
          </div>
        )}

        {numPages && (
          <p className="mt-2 text-sm text-gray-600 text-center">
            Page 1 of {numPages}
          </p>
        )}
      </div>
    </div>
  );
}

export default TestPage;