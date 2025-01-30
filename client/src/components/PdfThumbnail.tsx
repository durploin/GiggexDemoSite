import { useEffect, useRef } from "react";
import * as pdfjsLib from "pdfjs-dist";

// Set the worker source - required for pdf.js to work
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface PdfThumbnailProps {
  url: string;
  width?: number;
  onThumbnailGenerated?: (thumbnailUrl: string) => void;
}

export const PdfThumbnail = ({ url, width = 96, onThumbnailGenerated }: PdfThumbnailProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const generateThumbnail = async () => {
      if (!url || !canvasRef.current) return;

      try {
        const loadingTask = pdfjsLib.getDocument(url);
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);

        // Calculate height to maintain aspect ratio
        const viewport = page.getViewport({ scale: 1.0 });
        const scale = width / viewport.width;
        const scaledViewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');

        if (!context) return;

        canvas.width = scaledViewport.width;
        canvas.height = scaledViewport.height;

        const renderContext = {
          canvasContext: context,
          viewport: scaledViewport,
        };

        await page.render(renderContext).promise;

        // Convert canvas to data URL and pass it to parent
        const thumbnailUrl = canvas.toDataURL('image/png');
        onThumbnailGenerated?.(thumbnailUrl);
      } catch (error) {
        console.error('Error generating PDF thumbnail:', error);
      }
    };

    generateThumbnail();
  }, [url, width, onThumbnailGenerated]);

  return <canvas ref={canvasRef} className="hidden" />;
};

export default PdfThumbnail;
