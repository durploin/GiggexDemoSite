import * as React from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ZoomIn, ZoomOut, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

interface DocumentViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentId: string;
  mimeType: string;
}

function DocumentViewerModal({
  isOpen,
  onClose,
  documentId,
  mimeType,
}: DocumentViewerModalProps) {
  const [scale, setScale] = React.useState(1);
  const [isDragging, setIsDragging] = React.useState(false);
  const [position, setPosition] = React.useState({ x: 0, y: 0 });
  const [startPosition, setStartPosition] = React.useState({ x: 0, y: 0 });
  const [error, setError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  const isPDF = mimeType.includes('pdf');

  // Fetch the document URL
  const { data: urlData } = useQuery({
    queryKey: [`/api/documents/${documentId}/url`],
    enabled: isOpen,
  });

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isPDF) {
      setIsDragging(true);
      setStartPosition({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || isPDF) return;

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

  React.useEffect(() => {
    if (!isOpen) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setError(null);
      setIsLoading(true);
    }
  }, [isOpen]);

  React.useEffect(() => {
    if (urlData?.url) {
      setIsLoading(false);
    }
  }, [urlData?.url]);

  if (!urlData?.url) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogTitle className="sr-only">
        Document Viewer
      </DialogTitle>
      <DialogContent className="max-w-[90vw] max-h-[90vh] p-0">
        <div className="fixed top-4 right-4 z-50 flex gap-2">
          {!isPDF && (
            <>
              <Button variant="outline" size="icon" onClick={handleZoomIn}>
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" onClick={handleZoomOut}>
                <ZoomOut className="h-4 w-4" />
              </Button>
            </>
          )}
          <Button variant="outline" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div 
          className="w-full h-[90vh] overflow-auto relative bg-background"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {isLoading && !error && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-muted-foreground">Loading...</div>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex items-center justify-center text-destructive">
              {error}
            </div>
          )}

          {!isLoading && isPDF ? (
            <div className="flex flex-col items-center justify-center h-full">
              <p className="text-center mb-4 text-muted-foreground">
                PDF viewing is currently not supported in the browser.
              </p>
              <Button 
                variant="outline"
                onClick={() => window.open(urlData.url, '_blank')}
                className="flex items-center gap-2"
              >
                Download PDF
              </Button>
            </div>
          ) : (
            <div 
              className={cn(
                "absolute transition-transform duration-0",
                isDragging ? "cursor-grabbing" : "cursor-grab"
              )}
              style={{
                transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`
              }}
            >
              <img 
                src={urlData.url}
                alt="Document preview"
                className="max-w-none"
                draggable={false}
                onLoad={() => setIsLoading(false)}
                onError={() => {
                  setError("Failed to load image");
                  setIsLoading(false);
                }}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;