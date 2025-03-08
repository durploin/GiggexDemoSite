import { useState, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import "react-pdf/dist/esm/Page/TextLayer.css";
import "react-pdf/dist/esm/Page/AnnotationLayer.css";

// Set worker source
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;

function TestPage() {
  const [error, setError] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [numPages, setNumPages] = useState<number | null>(null);
  const documentPath = "3/cv_2025-03-08/271_v38_CV.pdf";

  console.log('Attempting to load PDF at path:', documentPath);

  useEffect(() => {
    // First fetch the SAS URL
    fetch(`/api/documents/view?path=${encodeURIComponent(documentPath)}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          setError(data.error);
        } else if (data.url) {
          setPdfUrl(data.url);
        } else {
          setError('No PDF URL returned');
        }
      })
      .catch(err => {
        console.error('Error fetching PDF URL:', err);
        setError(String(err));
      });
  }, []);

  function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages);
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF Viewer Test</h1>
      <div className="grid grid-cols-1 gap-8">
        {error && (
          <div className="text-red-500">{error}</div>
        )}
        <div>
          <h2 className="text-lg font-medium mb-2">PDF Document</h2>
          <div className="border rounded-lg p-4 bg-white">
            <div className="w-full overflow-hidden">
              {pdfUrl ? (
                <Document
                  file={pdfUrl}
                  onLoadSuccess={onDocumentLoadSuccess}
                  onLoadError={(error) => {
                    console.error('Error loading PDF:', error);
                    setError('Failed to load PDF');
                  }}
                >
                  {Array.from(new Array(numPages || 0), (el, index) => (
                    <Page 
                      key={`page_${index + 1}`}
                      pageNumber={index + 1} 
                      width={800}
                      className="mb-4"
                    />
                  ))}
                </Document>
              ) : (
                <div className="flex items-center justify-center h-[600px]">
                  <p className="text-gray-500">Loading PDF...</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TestPage;