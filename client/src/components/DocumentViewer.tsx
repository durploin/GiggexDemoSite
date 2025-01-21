import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { FileText, Loader2, Trash2 } from "lucide-react";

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
  const { toast } = useToast();

  const handleView = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(
        `/api/credentials/${credentialId}/documents/${documentId}/view`,
        {
          method: 'GET',
          credentials: "include"
        }
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = await response.json();

      if (!data.url) {
        throw new Error('No valid document URL returned');
      }

      window.open(data.url, '_blank', 'noopener,noreferrer');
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

      <Button
        variant="outline"
        size="sm"
        onClick={handleDelete}
        disabled={isDeleting}
      >
        {isDeleting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Trash2 className="h-4 w-4 text-red-500" />
        )}
      </Button>
    </div>
  );
}