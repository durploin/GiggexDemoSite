import { Document, Page } from 'react-pdf';
import { useState } from 'react';

function TestPage() {
  const [pngUrl, setPngUrl] = useState<string | null>(null);

  const onRenderSuccess = (page: any) => {
    const canvas = page.canvas;
    if (canvas) {
      setPngUrl(canvas.toDataURL());
    }
  };

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF First Page Test</h1>
      <div className="grid grid-cols-1 gap-8">
        <div>
          <h2 className="text-lg font-medium mb-2">PDF First Page as PNG</h2>
          <div className="border rounded-lg p-4 bg-white">
            <Document file="/Rude-1.pdf">
              <Page 
                pageNumber={1} 
                onRenderSuccess={onRenderSuccess}
              />
            </Document>
            {pngUrl && (
              <img src={pngUrl} alt="First page as PNG" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TestPage;