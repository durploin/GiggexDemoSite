import { useState, useEffect } from 'react';

function TestPage() {
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/pdf/first-page')
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          setError(data.error);
        } else if (data.urls && data.urls[0]) {
          setPngUrl(data.urls[0]);
        } else {
          setError('No PNG URL returned from conversion');
        }
      })
      .catch(err => setError(String(err)));
  }, []);

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-2xl font-bold mb-4">PDF First Page Test</h1>
      <div className="grid grid-cols-1 gap-8">
        {error && (
          <div className="text-red-500">{error}</div>
        )}
        {pngUrl && (
          <div>
            <h2 className="text-lg font-medium mb-2">PDF Thumbnail</h2>
            <div className="border rounded-lg p-4 bg-white">
              <div className="w-[200px] h-[100px] overflow-hidden">
                <img 
                  src={pngUrl} 
                  alt="First page thumbnail" 
                  className="w-full object-cover object-top"
                  style={{ height: '200px' }} // Show top portion only
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default TestPage;