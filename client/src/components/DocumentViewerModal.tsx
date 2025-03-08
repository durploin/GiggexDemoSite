import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';

// Initialize worker from CDN
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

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
  const [error, setError] = React.useState<string | null>(null);
  const isPDF = mimeType.includes('pdf');

  if (!documentUrl) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Document Preview</DialogTitle>
        </DialogHeader>
        <div className="overflow-y-auto max-h-[80vh]">
          {error ? (
            <div className="flex items-center justify-center h-full text-destructive">
              {error}
            </div>
          ) : isPDF ? (
            <Document
              file={documentUrl}
              onLoadError={(err) => setError("Failed to load PDF. Please try again.")}
              loading={
                <div className="flex items-center justify-center h-full p-4">
                  Loading PDF...
                </div>
              }
            >
              <Page 
                pageNumber={1} 
                renderAnnotationLayer={false}
                renderTextLayer={false}
              />
            </Document>
          ) : (
            <img 
              src={documentUrl}
              alt="Document preview"
              className="w-full h-auto"
              onError={() => setError("Failed to load image. Please try again.")}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;