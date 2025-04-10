import * as React from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ZoomIn, ZoomOut, X, FileText, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";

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
  const [isLoading, setIsLoading] = useState(true);

  const isPDF = mimeType?.toLowerCase().includes('pdf');
  
  // Log document details for debugging
  useEffect(() => {
    if (isOpen) {
      console.log('Opening document:', { 
        url: documentUrl,
        mimeType,
        isPDF
      });
      
      // Reset loading state when a new document is opened
      setIsLoading(true);
      
      // Simulate loading completion
      const timer = setTimeout(() => {
        setIsLoading(false);
      }, 1000);
      
      return () => clearTimeout(timer);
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
  
  const handleDownload = () => {
    window.open(documentUrl, '_blank');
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
          <Button variant="outline" size="icon" onClick={handleDownload} title="Download Document">
            <Download className="h-4 w-4" />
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
          {isLoading ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="animate-pulse text-muted-foreground">Loading document...</div>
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
              {isPDF ? (
                <div className="flex flex-col items-center justify-center gap-4 p-8">
                  <p className="text-lg font-medium">PDF Document</p>
                  <p className="text-sm text-muted-foreground">PDF viewing in the app is currently unavailable</p>
                  <Button 
                    onClick={handleDownload} 
                    className="mt-4"
                    variant="default"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Open PDF in New Tab
                  </Button>
                  <img 
                    src={documentUrl.replace('.pdf', '.png').replace('.PDF', '.png') || '/placeholder-pdf.png'} 
                    alt="PDF Thumbnail" 
                    className="max-w-xs mt-4 border rounded shadow-sm"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.style.display = 'none';
                    }}
                  />
                </div>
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
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;