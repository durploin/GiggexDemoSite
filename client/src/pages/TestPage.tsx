import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function TestPage() {
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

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
              <div 
                className="w-[200px] h-[100px] overflow-hidden cursor-pointer border-[3px] border-gray-100 rounded-md hover:border-gray-200 transition-colors"
                onClick={() => setIsDialogOpen(true)}
              >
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

        {/* Full size image dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Full Page Preview</DialogTitle>
            </DialogHeader>
            <div className="overflow-y-auto max-h-[80vh]">
              {pngUrl && (
                <img 
                  src={pngUrl} 
                  alt="Full page preview" 
                  className="w-full h-auto"
                />
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

export default TestPage;