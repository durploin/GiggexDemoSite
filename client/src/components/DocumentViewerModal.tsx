import * as React from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Document, Page } from "react-pdf";
import { ZoomIn, ZoomOut, X, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";

// Import our PDF setup
import "../pdf-worker-setup";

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
  const [useFallback, setUseFallback] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const isPDF = mimeType?.toLowerCase().includes('pdf');

  // Log document details for debugging
  useEffect(() => {
    if (isOpen && isPDF) {
      console.log('Opening PDF document:', { 
        url: documentUrl,
        mimeType
      });
    }
  }, [isOpen, documentUrl, mimeType, isPDF]);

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

  // Render PDF content
  const renderPdfContent = () => {
    if (useFallback) {
      return (
        <div className="flex flex-col items-center justify-center h-full gap-4 p-8">
          <iframe 
            src={`${documentUrl}#view=FitH`} 
            className="w-full h-[80vh]" 
            title="PDF Document"
          />
        </div>
      );
    }

    return (
      <Document
        file={documentUrl}
        loading={<div className="flex items-center justify-center h-full">Loading PDF...</div>}
        onLoadError={(error) => {
          console.error("Error loading PDF:", error);
          setPdfError(error.message);
          // Auto-switch to fallback after error
          setUseFallback(true);
        }}
        error={
          <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
            <p className="text-destructive font-semibold">Failed to load PDF file.</p>
            <p className="text-sm text-muted-foreground">{pdfError || "Please try again or contact support."}</p>
            <Button 
              onClick={() => setUseFallback(true)}
              variant="outline"
            >
              <FileText className="mr-2 h-4 w-4" />
              Use Alternative Viewer
            </Button>
          </div>
        }
      >
        <Page 
          pageNumber={1} 
          scale={1}
          error={
            <div className="flex items-center justify-center h-full p-6 text-destructive">
              Failed to render PDF page.
            </div>
          }
        />
      </Document>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {
      onClose();
      setScale(1);
      setPosition({ x: 0, y: 0 });
    }}>
      <DialogContent className="max-w-[90vw] max-h-[90vh] p-0">
        <DialogTitle className="sr-only">Document Viewer</DialogTitle>
        <DialogDescription className="sr-only">View your document in this popup window. Use the buttons to zoom in and out or close the viewer.</DialogDescription>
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
            {isPDF ? renderPdfContent() : (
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