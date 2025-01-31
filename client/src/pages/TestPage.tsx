import { useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

// Set worker path for pdf.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

function TestPage() {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generateThumbnail = async () => {
    try {
      setError(null);

      // Create temporary canvas
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Failed to get canvas context');
      }

      // Load PDF
      const pdfUrl = '/attached_assets/Rude-1.pdf';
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

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF Thumbnail Test</h1>

      <div className="space-y-4">
        <button 
          onClick={generateThumbnail}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
        >
          Generate Thumbnail
        </button>

        {error && <div className="p-4 text-red-500">Error: {error}</div>}

        {thumbnailUrl && (
          <img 
            src={thumbnailUrl} 
            alt="PDF Thumbnail"
            className="border border-gray-200 rounded-lg shadow-sm max-w-[200px]"
          />
        )}
      </div>
    </div>
  );
}

export default TestPage;