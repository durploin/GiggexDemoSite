import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Document, Page, pdfjs } from "react-pdf";
import { ZoomIn, ZoomOut, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Initialize PDF.js worker
const workerSrc = new URL(
  '../../node_modules/pdfjs-dist/build/pdf.worker.min.js',
  import.meta.url,
).toString();
console.log('PDF Worker URL:', workerSrc);
pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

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
  const [isDragging, setIsDragging] = React.useState(false);
  const [position, setPosition] = React.useState({ x: 0, y: 0 });
  const [startPosition, setStartPosition] = React.useState({ x: 0, y: 0 });
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [numPages, setNumPages] = React.useState<number | null>(null);
  const [currentPage, setCurrentPage] = React.useState(1);

  const isPDF = mimeType.includes('pdf');

  console.log('Document props:', { documentUrl, mimeType, isPDF });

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

  const handleDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    console.log('PDF loaded successfully:', { numPages });
    setNumPages(numPages);
    setIsLoading(false);
    setError(null);
  };

  const handleDocumentLoadError = (error: Error) => {
    console.error('Error loading PDF:', error);
    setError('Failed to load PDF document');
    setIsLoading(false);
  };

  const resetView = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
    setIsLoading(true);
    setError(null);
    setCurrentPage(1);
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {
      onClose();
      resetView();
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
              <Document
                file={documentUrl}
                onLoadSuccess={handleDocumentLoadSuccess}
                onLoadError={handleDocumentLoadError}
                loading={
                  <div className="flex items-center justify-center h-[90vh]">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                }
                error={
                  <div className="flex items-center justify-center h-[90vh] text-destructive">
                    {error || 'Failed to load PDF'}
                  </div>
                }
              >
                <Page 
                  pageNumber={currentPage} 
                  scale={scale}
                  loading={
                    <div className="flex items-center justify-center h-full">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  }
                  className="shadow-lg"
                />
              </Document>
            ) : (
              <img 
                src={documentUrl} 
                alt="Document preview" 
                className="max-w-none"
                draggable={false}
                onLoad={() => setIsLoading(false)}
              />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;