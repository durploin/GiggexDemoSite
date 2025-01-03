import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { FileText, Loader2 } from "lucide-react";

type DocumentViewerProps = {
  credentialId: number;
  documentId: number;
  documentName: string;
  onError?: (error: string) => void;
};

export default function DocumentViewer({ 
  credentialId, 
  documentId, 
  documentName,
  onError 
}: DocumentViewerProps) {
  const [isLoading, setIsLoading] = useState(false);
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
        viewUrl: data.viewUrl
      });

      if (!data.viewUrl) {
        throw new Error('No valid document URL returned');
      }

      // For local files, make sure we use the full URL
      const fullUrl = data.viewUrl.startsWith('http') 
        ? data.viewUrl 
        : `${window.location.origin}${data.viewUrl}`;

      console.log('Opening document URL:', fullUrl);
      window.open(fullUrl, '_blank', 'noopener,noreferrer');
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

  return (
    <Button 
      variant="outline" 
      size="sm"
      onClick={handleView}
      disabled={isLoading}
      className="w-full sm:w-auto"
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <>
          <FileText className="h-4 w-4 mr-2" />
          View {documentName}
        </>
      )}
    </Button>
  );
}