import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ZoomIn, ZoomOut, X } from "lucide-react";
import { Button } from "@/components/ui/button";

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
  }, [isOpen]);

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

        <div className="w-full h-[90vh] overflow-auto bg-background">
          {error ? (
            <div className="flex items-center justify-center h-full text-destructive">
              {error}
            </div>
          ) : mimeType.includes('pdf') ? (
            <div style={{ transform: `scale(${scale})`, transformOrigin: 'top center', height: '100%' }}>
              <iframe
                src={documentUrl}
                style={{ width: '100%', height: '100vh' }}
                className="border-0"
                title="PDF Viewer"
                onError={() => setError('Failed to load PDF file.')}
                allow="fullscreen"
                sandbox="allow-same-origin allow-scripts allow-downloads allow-forms"
              />
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <img 
                src={documentUrl} 
                alt="Document preview"
                className="max-w-none"
                style={{ transform: `scale(${scale})`, transformOrigin: 'center' }}
                onError={() => setError('Failed to load image.')}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;