import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { FileText, Loader2 } from "lucide-react";

type DocumentViewerProps = {
  credentialId: number;
  documentId: number;
  documentName: string;
};

export default function DocumentViewer({ credentialId, documentId, documentName }: DocumentViewerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleView = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/credentials/${credentialId}/documents/${documentId}/view`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = await response.json();

      // Open the SAS URL directly in a new tab
      if (data.sasUrl) {
        window.open(data.sasUrl, '_blank', 'noopener,noreferrer');
      } else {
        throw new Error("No valid document URL received");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to view document",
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