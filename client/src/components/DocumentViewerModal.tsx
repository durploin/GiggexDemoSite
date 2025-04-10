import * as React from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef } from "react";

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
  const modalRef = useRef<HTMLDivElement>(null);
  const isPDF = mimeType?.toLowerCase().includes('pdf');
  
  // Handle ESC key and outside clicks
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('mousedown', handleClickOutside);
      
      // Add body class to prevent scrolling
      document.body.classList.add('overflow-hidden');
      
      console.log('Opening document:', { 
        url: documentUrl,
        mimeType,
        isPDF
      });
      
      // Reset loading state
      setIsLoading(true);

      // Cleanup
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('mousedown', handleClickOutside);
        document.body.classList.remove('overflow-hidden');
      };
    }
  }, [isOpen, onClose, documentUrl, mimeType, isPDF]);
  
  const handleDownload = () => {
    window.open(documentUrl, '_blank');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70">
      <div 
        ref={modalRef}
        className="relative bg-background rounded-lg max-w-[95vw] max-h-[95vh] overflow-hidden shadow-xl"
      >
        {/* Top controls */}
        <div className="absolute top-2 right-2 z-[110] flex gap-2">
          <Button variant="outline" size="icon" onClick={handleDownload} title="Download Document">
            <Download className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="w-[90vw] h-[90vh] overflow-hidden relative bg-background">
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="animate-pulse text-muted-foreground">Loading document...</div>
            </div>
          )}
          
          {isPDF ? (
            <iframe 
              src={`https://docs.google.com/viewer?url=${encodeURIComponent(documentUrl)}&embedded=true`}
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
      </div>
    </div>
  );
}

export default DocumentViewerModal;