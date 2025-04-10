import * as React from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Download, X, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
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
      
      // Simulate loading completion for non-PDF files
      if (!isPDF) {
        const timer = setTimeout(() => {
          setIsLoading(false);
        }, 500);
        
        return () => clearTimeout(timer);
      }
    }
  }, [isOpen, documentUrl, mimeType, isPDF]);
  
  const handleDownload = () => {
    window.open(documentUrl, '_blank');
  };

  const handleDialogChange = (open: boolean) => {
    // Only call onClose when explicitly closing
    if (!open) {
      onClose();
    }
  };
  
  // This stops propagation of toast close events
  const handleContainerClick = (e: React.MouseEvent) => {
    if (e.target instanceof HTMLElement && e.target.hasAttribute('toast-close')) {
      e.stopPropagation();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogChange}>
      <DialogContent className="max-w-[95vw] max-h-[95vh] p-0" onClick={handleContainerClick}>
        <DialogTitle className="sr-only">Document Viewer</DialogTitle>
        <DialogDescription className="sr-only">View your document in this popup window.</DialogDescription>
        
        {/* Top controls - simplified */}
        <div className="absolute top-2 right-2 z-50 flex gap-2">
          <Button variant="outline" size="icon" onClick={handleDownload} title="Download Document">
            <Download className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={onClose} className="document-close-btn">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="w-full h-[90vh] overflow-hidden relative bg-background">
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="animate-pulse text-muted-foreground">Loading document...</div>
            </div>
          )}
          
          {isPDF ? (
            <iframe 
              src={`https://docs.google.com/viewer?url=${encodeURIComponent(documentUrl)}&embedded=true&chrome=false&disablePopups=true`}
              className="w-full h-full border-0"
              title="PDF Document"
              onLoad={() => setIsLoading(false)}
              style={{ background: 'white' }}
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <img 
                src={documentUrl} 
                alt="Document preview"
                className="max-h-[85vh] max-w-[90vw] object-contain"
                onLoad={() => setIsLoading(false)}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;