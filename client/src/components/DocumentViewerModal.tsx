import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ZoomIn, ZoomOut, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Document, Page, pdfjs } from 'react-pdf';

// Initialize PDF.js with the worker from node_modules
try {
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.js',
    import.meta.url
  ).toString();
} catch (error) {
  console.error('Warning: Error initializing PDF worker:', error);
}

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
  const [numPages, setNumPages] = React.useState<number | null>(null);
  const [pageNumber, setPageNumber] = React.useState(1);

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

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setIsLoading(false);
  };

  React.useEffect(() => {
    if (!isOpen) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setError(null);
      setIsLoading(true);
      setPageNumber(1);
    }
  }, [isOpen]);

  if (!urlData?.url) return null;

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

        <div 
          className="w-full h-[90vh] overflow-auto relative bg-background"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center">
              Loading...
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex items-center justify-center text-destructive">
              {error}
            </div>
          )}

          {isPDF ? (
            <Document
              file={urlData.url}
              onLoadSuccess={onDocumentLoadSuccess}
              onLoadError={(error) => {
                console.error('PDF loading error:', error);
                setError("Failed to load PDF. Please try downloading it instead.");
                setIsLoading(false);
              }}
              className="flex justify-center"
              loading={
                <div className="p-4 text-center">
                  Loading PDF...
                </div>
              }
            >
              <Page 
                pageNumber={pageNumber} 
                scale={scale}
                className="shadow-lg"
                loading={
                  <div className="p-4 text-center">
                    Loading page {pageNumber}...
                  </div>
                }
                error={
                  <div className="p-4 text-center text-destructive">
                    Failed to load page. Please try downloading the PDF instead.
                  </div>
                }
              />
            </Document>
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