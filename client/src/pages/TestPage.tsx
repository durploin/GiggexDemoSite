import { useState } from 'react';

function TestPage() {
  const [error, setError] = useState<string | null>(null);
  const documentPath = "3/cv_2025-03-08/271_v38_CV.pdf";

  console.log('Attempting to load PDF at path:', documentPath);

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
            <div className="w-full h-[600px] overflow-hidden">
              <object
                data={`/api/documents/view?path=${encodeURIComponent(documentPath)}`}
                type="application/pdf"
                className="w-full h-full"
                onError={(e) => {
                  console.error('PDF loading error:', e);
                  setError('Failed to load PDF');
                }}
              >
                <iframe 
                  src={`/api/documents/view?path=${encodeURIComponent(documentPath)}`}
                  width="100%"
                  height="100%"
                  style={{ border: 'none' }}
                >
                  <p>PDF cannot be displayed</p>
                </iframe>
              </object>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TestPage;