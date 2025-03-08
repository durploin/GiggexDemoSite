import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Document, Page } from "react-pdf";
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';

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
  const isPDF = mimeType.includes('pdf');

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Document Preview</DialogTitle>
        </DialogHeader>
        <div className="overflow-y-auto max-h-[80vh]">
          {isPDF ? (
            <Document
              file={documentUrl}
              loading={
                <div className="flex items-center justify-center h-full p-4">
                  Loading PDF...
                </div>
              }
              error={
                <div className="flex items-center justify-center h-full p-4 text-destructive">
                  Error loading PDF. Please try again.
                </div>
              }
            >
              <Page pageNumber={1} />
            </Document>
          ) : (
            <img 
              src={documentUrl} 
              alt="Document preview"
              className="w-full h-auto"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;