import { FC, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface Props {
  documentId: string;
  autoScroll?: boolean;
}

interface DocumentData {
  metadata: {
    processingMetadata?: {
      endTime: string;
    };
    version?: string;
  };
  extractedData: {
    firstName?: string;
    lastName?: string;
    dateOfBirth?: string;
    documentNumber?: string;
    streetAddress?: string;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    thumbnailInfo?: {
      path: string;
    };
    thumbnailError?: string;
  };
}

const DocumentContent: FC<Props> = ({ documentId, autoScroll = false }) => {
  const contentRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, error } = useQuery<DocumentData>({
    queryKey: [`/api/documents/${documentId}/content`],
    enabled: !!documentId,
  });

  // Auto-scroll effect
  useEffect(() => {
    if (autoScroll && contentRef.current && data?.extractedData) {
      contentRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [data?.extractedData, autoScroll]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-4">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load document content
        </AlertDescription>
      </Alert>
    );
  }

  if (!data) {
    return null;
  }

  const { metadata, extractedData } = data;

  // Check for thumbnail path in metadata.extractedData
  const thumbnailPath = extractedData?.thumbnailInfo?.path;
  const thumbnailError = extractedData?.thumbnailError;

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>Document Content</CardTitle>
        <CardDescription>
          Processed at: {new Date(metadata?.processingMetadata?.endTime || new Date()).toLocaleString()}
          {metadata?.version && <span className="ml-2">(Version {metadata.version})</span>}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {thumbnailPath && (
          <div className="mb-4">
            <img 
              src={`/api/documents/thumbnail/${thumbnailPath}`}
              alt="Document thumbnail"
              className="max-w-full h-auto rounded-lg shadow-md"
            />
          </div>
        )}
        {thumbnailError && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>
              Failed to generate thumbnail: {thumbnailError}
            </AlertDescription>
          </Alert>
        )}
        <ScrollArea className="h-[400px] rounded-md border p-4">
          <div ref={contentRef}>
            {extractedData && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold mb-2">Personal Information</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-muted px-3 py-2 rounded-md">First Name</div>
                    <div className="bg-muted px-3 py-2 rounded-md">{extractedData.firstName || 'N/A'}</div>
                    <div className="bg-muted px-3 py-2 rounded-md">Last Name</div>
                    <div className="bg-muted px-3 py-2 rounded-md">{extractedData.lastName || 'N/A'}</div>
                    <div className="bg-muted px-3 py-2 rounded-md">Date of Birth</div>
                    <div className="bg-muted px-3 py-2 rounded-md">{extractedData.dateOfBirth || 'N/A'}</div>
                    <div className="bg-muted px-3 py-2 rounded-md">License Number</div>
                    <div className="bg-muted px-3 py-2 rounded-md">{extractedData.documentNumber || 'N/A'}</div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">Address Information</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-muted px-3 py-2 rounded-md">Street Address</div>
                    <div className="bg-muted px-3 py-2 rounded-md">{extractedData.streetAddress || extractedData.address || 'N/A'}</div>
                    <div className="bg-muted px-3 py-2 rounded-md">City</div>
                    <div className="bg-muted px-3 py-2 rounded-md">{extractedData.city || 'N/A'}</div>
                    <div className="bg-muted px-3 py-2 rounded-md">State</div>
                    <div className="bg-muted px-3 py-2 rounded-md">{extractedData.state || 'N/A'}</div>
                    <div className="bg-muted px-3 py-2 rounded-md">ZIP Code</div>
                    <div className="bg-muted px-3 py-2 rounded-md">{extractedData.zipCode || 'N/A'}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default DocumentContent;