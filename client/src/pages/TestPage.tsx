import { useState, useEffect } from 'react';
import DocumentViewerModal from "@/components/DocumentViewerModal";

function TestPage() {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('application/pdf');
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const documentPath = "3/cv_2025-03-08/271_v38_CV.pdf";

  useEffect(() => {
    // Get document view URL
    fetch(`/api/documents/view?path=${encodeURIComponent(documentPath)}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          setError(data.error);
        } else {
          console.log('Received document URL:', data.url);
          setPdfUrl(data.url);
          setMimeType(data.mimeType || 'application/pdf');
        }
      })
      .catch(err => setError(String(err)));
  }, []);

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF Document Viewer Test</h1>
      <div className="grid grid-cols-1 gap-8">
        {error && (
          <div className="text-red-500">{error}</div>
        )}
        {pdfUrl && (
          <div>
            <h2 className="text-lg font-medium mb-2">PDF Document</h2>
            <div 
              className="border rounded-lg p-4 bg-white cursor-pointer"
              onClick={() => setIsDialogOpen(true)}
            >
              <div className="text-center text-gray-600">
                Click to view document
              </div>
            </div>
          </div>
        )}

        {/* Document viewer modal */}
        <DocumentViewerModal 
          isOpen={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          documentUrl={pdfUrl || ''}
          mimeType={mimeType}
        />
      </div>
    </div>
  );
}

export default TestPage;