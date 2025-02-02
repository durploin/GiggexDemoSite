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
        } else {
          setPngUrl(data.url);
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
            <h2 className="text-lg font-medium mb-2">PDF First Page</h2>
            <div className="border rounded-lg p-4 bg-white">
              <img src={pngUrl} alt="First page" className="max-w-full h-auto" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default TestPage;