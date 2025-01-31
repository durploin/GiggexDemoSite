import { useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { pdfjs } from 'react-pdf';

// Ensure PDF.js worker is configured
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjs.GlobalWorkerOptions.workerSrc;

function TestPage() {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generateThumbnail = async () => {
    try {
      setError(null);
      setThumbnailUrl(null);

      // Create temporary canvas
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Failed to get canvas context');
      }

      // Load PDF from attached_assets
      const response = await fetch('/attached_assets/Rude-1.pdf');
      const pdfBlob = await response.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({data: pdfBlob}).promise;
      console.log('PDF loaded successfully');

      // Get first page
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 0.5 });
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      // Render PDF page to canvas
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;

      // Convert to PNG
      const thumbnailDataUrl = canvas.toDataURL('image/png');
      setThumbnailUrl(thumbnailDataUrl);

    } catch (error) {
      console.error('PDF processing error:', error);
      setError(`Failed to process PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF Thumbnail Test</h1>

      <button 
        onClick={generateThumbnail}
        className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
      >
        Generate Thumbnail
      </button>

      {error && (
        <div className="mt-4 p-4 border border-red-200 bg-red-50 text-red-600 rounded-md">
          {error}
        </div>
      )}

      {thumbnailUrl && (
        <div className="mt-4">
          <h2 className="text-lg font-semibold mb-2">Generated Thumbnail:</h2>
          <img 
            src={thumbnailUrl} 
            alt="PDF Thumbnail"
            className="border border-gray-200 rounded-lg shadow-sm max-w-[200px]"
          />
        </div>
      )}
    </div>
  );
}

export default TestPage;