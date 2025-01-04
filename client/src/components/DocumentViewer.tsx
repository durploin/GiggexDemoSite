import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { FileText, Loader2, Info, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type DocumentViewerProps = {
  credentialId: number;
  documentId: number;
  documentName: string;
  onError?: (error: string) => void;
  onDeleted?: () => void;
};

export default function DocumentViewer({ 
  credentialId, 
  documentId, 
  documentName,
  onError,
  onDeleted
}: DocumentViewerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [metadata, setMetadata] = useState<any>(null);
  const [showMetadata, setShowMetadata] = useState(false);
  const { toast } = useToast();

  const handleView = async () => {
    try {
      setIsLoading(true);
      console.log('Requesting document view URL for:', { credentialId, documentId, documentName });

      const response = await fetch(
        `/api/credentials/${credentialId}/documents/${documentId}/view`,
        {
          method: 'GET',
          credentials: "include",
          headers: {
            "Accept": "application/json",
          }
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Failed to fetch document URL');
      }

      const data = await response.json();
      console.log('Received document response:', {
        documentId,
        documentName,
        sasUrl: data.sasUrl
      });

      if (!data.sasUrl) {
        throw new Error('No valid document URL returned');
      }

      // Open document in new tab using the SAS URL
      window.open(data.sasUrl, '_blank', 'noopener,noreferrer');
    } catch (error) {
      console.error('Document view error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to view document';
      onError?.(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      setIsDeleting(true);
      const response = await fetch(
        `/api/credentials/${credentialId}/documents/${documentId}`,
        {
          method: 'DELETE',
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      toast({
        title: "Success",
        description: "Document deleted successfully",
      });

      onDeleted?.();
    } catch (error) {
      console.error('Error deleting document:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete document",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const fetchMetadata = async () => {
    try {
      const response = await fetch(
        `/api/credentials/${credentialId}/documents/${documentId}/metadata`,
        {
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = await response.json();
      setMetadata(data);
      setShowMetadata(true);
    } catch (error) {
      console.error('Error fetching metadata:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to fetch document metadata",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex gap-2">
      <Button 
        variant="outline" 
        size="sm"
        onClick={handleView}
        disabled={isLoading}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <>
            <FileText className="h-4 w-4 mr-2" />
            View
          </>
        )}
      </Button>

      <Dialog open={showMetadata} onOpenChange={setShowMetadata}>
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchMetadata}
          >
            <Info className="h-4 w-4 mr-2" />
            Info
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Document Information</DialogTitle>
            <DialogDescription>
              Details and extracted information from {documentName}
            </DialogDescription>
          </DialogHeader>
          {metadata && (
            <div className="space-y-4">
              <div>
                <h4 className="font-medium">Document Details</h4>
                <div className="mt-2 space-y-2">
                  <p><span className="font-medium">Type:</span> {metadata.documentType}</p>
                  <p><span className="font-medium">Status:</span> {metadata.verificationStatus}</p>
                  <p><span className="font-medium">Uploaded:</span> {new Date(metadata.uploadedAt).toLocaleString()}</p>
                </div>
              </div>

              {metadata.extractedData && (
                <div>
                  <h4 className="font-medium">Extracted Information</h4>
                  <div className="mt-2 space-y-2">
                    {metadata.extractedData.keyValuePairs?.map((pair: any, index: number) => (
                      <p key={index}>
                        <span className="font-medium">{pair.key}:</span> {pair.value}
                      </p>
                    ))}
                    {metadata.extractedData.extractedDates?.length > 0 && (
                      <p>
                        <span className="font-medium">Dates Found:</span>{' '}
                        {metadata.extractedData.extractedDates.join(', ')}
                      </p>
                    )}
                    {metadata.extractedData.licensesAndCertifications?.length > 0 && (
                      <p>
                        <span className="font-medium">Licenses Found:</span>{' '}
                        {metadata.extractedData.licensesAndCertifications.join(', ')}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled={isDeleting}
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4 text-red-500" />
            )}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Document</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this document? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-500 hover:bg-red-600">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}