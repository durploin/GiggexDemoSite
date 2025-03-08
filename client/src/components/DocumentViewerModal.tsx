import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";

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
  // Get SAS URL
  const { data: urlData, isLoading } = useQuery<{ url: string }>({
    queryKey: [`document-url-${documentUrl}`],
    queryFn: async () => {
      const response = await fetch(documentUrl);
      if (!response.ok) throw new Error('Failed to fetch document URL');
      return response.json();
    },
    enabled: isOpen && !!documentUrl,
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Document Preview</DialogTitle>
        </DialogHeader>
        <div className="overflow-y-auto max-h-[80vh]">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">Loading...</div>
          ) : urlData?.url ? (
            <img 
              src={urlData.url}
              alt="Document preview"
              className="w-full h-auto"
            />
          ) : (
            <div className="flex items-center justify-center h-full text-destructive">
              Failed to load document
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;