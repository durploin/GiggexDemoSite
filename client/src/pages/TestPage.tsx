import { useEffect, useRef } from "react";
import * as pdfjsLib from 'pdfjs-dist';

function TestPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const renderPDF = async () => {
      if (canvasRef.current) {
        try {
          const pdf = await pdfjsLib.getDocument('/attached_assets/Rude-1.pdf').promise;
          const page = await pdf.getPage(1);
          const viewport = page.getViewport({ scale: 1.0 });
          const canvas = canvasRef.current;
          const context = canvas.getContext('2d');

          if (context) {
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({
              canvasContext: context,
              viewport: viewport
            }).promise;
          }
        } catch (error) {
          console.error('Error rendering PDF:', error);
        }
      }
    };

    renderPDF();
  }, []);

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF First Page Preview</h1>
      <canvas 
        ref={canvasRef}
        className="border border-gray-200 rounded-lg shadow-sm"
      />
    </div>
  );
}

export default TestPage;