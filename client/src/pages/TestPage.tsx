import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function TestPage() {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    // Get latest CV URL
    fetch('/api/documents/cv')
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
      .catch(err => setError(String(err)));
  }, []);

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF Viewer Test</h1>
      <div className="grid grid-cols-1 gap-8">
        {error && (
          <div className="text-red-500">{error}</div>
        )}
        {pdfUrl && (
          <div>
            <h2 className="text-lg font-medium mb-2">PDF Document</h2>
            <div className="border rounded-lg p-4 bg-white">
              <div className="w-full h-[600px] overflow-hidden">
                <object
                  data={pdfUrl}
                  type="application/pdf"
                  className="w-full h-full"
                >
                  <p>PDF cannot be displayed</p>
                </object>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default TestPage;