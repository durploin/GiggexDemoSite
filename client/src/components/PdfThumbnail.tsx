import { FC, useEffect, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist/webpack';

interface PdfThumbnailProps {
  file: File;
  onThumbnailGenerated?: (thumbnailBlob: Blob) => void;
}

export const PdfThumbnail: FC<PdfThumbnailProps> = ({ file, onThumbnailGenerated }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const renderThumbnail = async () => {
      if (!file || !canvasRef.current) return;

      try {
        const pdf = await pdfjsLib.getDocument(URL.createObjectURL(file)).promise;
        const page = await pdf.getPage(1); // Get first page
        const scale = 0.5; // Smaller scale for thumbnail
        const viewport = page.getViewport({ scale });
        
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (!context) return;
        
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        
        const renderContext = {
          canvasContext: context,
          viewport: viewport,
        };

        await page.render(renderContext).promise;

        // Convert canvas to blob
        canvas.toBlob((blob) => {
          if (blob && onThumbnailGenerated) {
            onThumbnailGenerated(blob);
          }
        }, 'image/png');
      } catch (error) {
        console.error('Error generating PDF thumbnail:', error);
      }
    };

    renderThumbnail();
  }, [file, onThumbnailGenerated]);

  return <canvas ref={canvasRef} style={{ display: 'none' }} />;
};

export default PdfThumbnail;
