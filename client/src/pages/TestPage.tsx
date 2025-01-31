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

      // Load PDF from local file
      const pdfUrl = '/attached_assets/Rude-1.pdf';
      console.log('Loading PDF from:', pdfUrl);
      const pdf = await pdfjsLib.getDocument(pdfUrl).promise;
      console.log('PDF loaded successfully');

      // Get first page
      const page = await pdf.getPage(1);
      console.log('Got first page');

      // Set canvas size for thumbnail (scaled down)
      const viewport = page.getViewport({ scale: 0.5 });
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      // Render PDF page to canvas
      console.log('Rendering page to canvas');
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;
      console.log('Page rendered successfully');

      // Convert to PNG
      try {
        const thumbnailDataUrl = canvas.toDataURL('image/png');
        console.log('Successfully converted to PNG');
        setThumbnailUrl(thumbnailDataUrl);
      } catch (e) {
        console.error('Error converting to PNG:', e);
        setError('Failed to create thumbnail: PNG conversion error');
      }

    } catch (error) {
      console.error('Error generating thumbnail:', error);
      setError(`Failed to render PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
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

      {error && <div className="p-4 text-red-500">Error: {error}</div>}

      {thumbnailUrl && (
        <img 
          src={thumbnailUrl} 
          alt="PDF Thumbnail"
          className="border border-gray-200 rounded-lg shadow-sm max-w-[200px] mt-4"
        />
      )}
    </div>
  );
}

export default TestPage;