import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ZoomIn, ZoomOut, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DocumentViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentUrl: string;
  mimeType: string;
  blobPath?: string;  // Add blobPath prop
}

function DocumentViewerModal({
  isOpen,
  onClose,
  documentUrl,
  mimeType,
  blobPath,
}: DocumentViewerModalProps) {
  const [scale, setScale] = React.useState(1);
  const [isDragging, setIsDragging] = React.useState(false);
  const [position, setPosition] = React.useState({ x: 0, y: 0 });
  const [startPosition, setStartPosition] = React.useState({ x: 0, y: 0 });
  const [pdfImage, setPdfImage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);

  const isPDF = mimeType.includes('pdf');

  React.useEffect(() => {
    if (isPDF && isOpen && blobPath) {
      setIsLoading(true);
      // Pass the blobPath as a query parameter
      fetch(`/api/pdf/first-page?blobPath=${encodeURIComponent(blobPath)}`)
        .then(res => res.json())
        .then(data => {
          if (data.error) {
            setError(data.error);
          } else if (data.url || (data.urls && data.urls[0])) {
            // Handle both response formats
            setPdfImage(data.url || data.urls[0]);
          } else {
            setError('No PNG URL returned from conversion');
          }
        })
        .catch(err => setError(String(err)))
        .finally(() => setIsLoading(false));
    }
  }, [isPDF, isOpen, blobPath]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setStartPosition({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - startPosition.x,
      y: e.clientY - startPosition.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev + 0.2, 3));
  };

  const handleZoomOut = () => {
    setScale(prev => Math.max(prev - 0.2, 0.5));
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {
      onClose();
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setPdfImage(null);
      setError(null);
    }}>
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

        <div 
          className="w-full h-[90vh] overflow-hidden relative bg-background"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <div 
            className={cn(
              "absolute transition-transform duration-0",
              isDragging ? "cursor-grabbing" : "cursor-grab"
            )}
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`
            }}
          >
            {isPDF ? (
              isLoading ? (
                <div className="flex items-center justify-center h-full">
                  Loading PDF...
                </div>
              ) : error ? (
                <div className="flex items-center justify-center h-full text-red-500">
                  Error loading PDF: {error}
                </div>
              ) : pdfImage ? (
                <img 
                  src={pdfImage}
                  alt="PDF preview"
                  className="max-w-none"
                  draggable={false}
                />
              ) : null
            ) : (
              <img 
                src={documentUrl} 
                alt="Document preview"
                className="max-w-none"
                draggable={false}
              />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;