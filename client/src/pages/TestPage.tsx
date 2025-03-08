import * as React from "react";
import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";

function TestPage() {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const documentPath = "3/cv_2025-03-08/271_v38_CV.pdf";

  useEffect(() => {
    fetch(`/api/documents/view?path=${encodeURIComponent(documentPath)}`)
      .then(response => response.json())
      .then(data => {
        if (data.url) {
          console.log('Received SAS URL:', data.url);
          setPdfUrl(data.url);
          setIsLoading(false);
        } else {
          setError('No URL received from server');
          setIsLoading(false);
        }
      })
      .catch(error => {
        console.error('Error fetching PDF URL:', error);
        setError(error.message);
        setIsLoading(false);
      });
  }, []);

  const openPdfInNewTab = () => {
    if (pdfUrl) {
      window.open(pdfUrl, '_blank');
    }
  };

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
            {isLoading ? (
              <div className="flex items-center justify-center h-[200px]">
                <div className="text-muted-foreground">Loading...</div>
              </div>
            ) : pdfUrl ? (
              <div className="flex flex-col items-center gap-4">
                <div className="w-[200px] h-[200px] flex items-center justify-center border rounded-lg bg-gray-50">
                  <FileText className="w-16 h-16 text-gray-400" />
                </div>
                <Button 
                  onClick={openPdfInNewTab}
                  className="w-full max-w-[200px]"
                >
                  Open PDF
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TestPage;