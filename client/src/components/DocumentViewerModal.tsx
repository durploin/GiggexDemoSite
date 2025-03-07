import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ZoomIn, ZoomOut, X, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DocumentViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentUrl: string;
  mimeType: string;
}

function DocumentViewerModal({
  isOpen,
  onClose,
  documentUrl,
  mimeType,
}: DocumentViewerModalProps) {
  const [scale, setScale] = React.useState(1);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) {
      setError(null);
      setScale(1);
    }

    // Verify the URL is valid when modal opens
    if (isOpen && documentUrl) {
      fetch(documentUrl, { method: 'HEAD' })
        .then(response => {
          if (!response.ok) {
            throw new Error('Failed to access document URL');
          }
        })
        .catch(() => {
          setError('Failed to load document. The URL might have expired.');
        });
    }
  }, [isOpen, documentUrl]);

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev + 0.2, 3));
  };

  const handleZoomOut = () => {
    setScale(prev => Math.max(prev - 0.2, 0.5));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[90vw] max-h-[90vh] p-0">
        <div className="fixed top-4 right-4 z-50 flex gap-2">
          <Button variant="outline" size="icon" onClick={handleZoomIn}>
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={handleZoomOut}>
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="w-full h-[90vh] overflow-hidden relative bg-background">
          {error ? (
            <div className="flex items-center justify-center h-full text-destructive">
              {error}
            </div>
          ) : mimeType.includes('pdf') ? (
            <div style={{ transform: `scale(${scale})`, transformOrigin: 'center', height: '100%' }}>
              <iframe
                src={documentUrl}
                className="w-full h-full border-0"
                title="PDF Viewer"
                onError={() => setError('Failed to load PDF file.')}
                sandbox="allow-same-origin allow-scripts allow-forms"
              />
            </div>
          ) : (
            <img 
              src={documentUrl} 
              alt="Document preview"
              className="max-w-none"
              style={{ transform: `scale(${scale})`, transformOrigin: 'center' }}
              onError={() => setError('Failed to load image.')}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;