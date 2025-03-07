import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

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

  React.useEffect(() => {
    if (!isOpen) {
      setError(null);
      return;
    }

    // Verify URL is accessible when modal opens
    fetch(documentUrl, { method: 'HEAD' })
      .then(response => {
        if (!response.ok) {
          setError('Unable to access document. Please try again.');
        }
      })
      .catch(() => {
        setError('Failed to access document URL.');
      });
  }, [isOpen, documentUrl]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[90vw] max-h-[90vh] p-0">
        <div className="fixed top-4 right-4 z-50">
          <Button variant="outline" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="w-full h-[90vh] overflow-auto bg-background">
          {error ? (
            <div className="flex items-center justify-center h-full text-destructive">
              {error}
            </div>
          ) : mimeType.includes('pdf') ? (
            <embed
              src={documentUrl}
              type="application/pdf"
              width="100%"
              height="100%"
              className="border-0"
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <img 
                src={documentUrl} 
                alt="Document preview"
                className="max-w-none max-h-full"
                onError={() => setError('Failed to load image.')}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DocumentViewerModal;