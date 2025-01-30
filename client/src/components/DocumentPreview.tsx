import { FC, useState } from 'react';
import { FileText, FileImage, Upload, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { Card } from './ui/card';
import { PdfThumbnail } from './PdfThumbnail';

interface DocumentPreviewProps {
  id: number; 
  fileName: string;
  fileUrl: string;
  uploadedAt: string;
  status: string;
  mimeType: string;
  metadata?: {
    thumbnailUrl?: string;
  };
}

export const DocumentPreview: FC<DocumentPreviewProps> = ({
  id,
  fileName,
  fileUrl,
  uploadedAt,
  status,
  mimeType,
  metadata
}) => {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(metadata?.thumbnailUrl || null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const isPDF = mimeType === 'application/pdf';
  const isImage = mimeType.startsWith('image/');

  const handleError = (err: string) => {
    console.error('Document preview error:', err);
    setError(err);
    setIsLoading(false);
  };

  return (
    <Card className="p-4 mt-4">
      <div className="flex items-start gap-4">
        <div className="w-24 h-24 border rounded-md overflow-hidden flex items-center justify-center bg-muted">
          {isPDF ? (
            // Use stored thumbnail if available, otherwise try to generate one
            thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={fileName}
                className="w-full h-full object-contain"
                onError={() => handleError('Failed to load PDF preview')}
              />
            ) : (
              <div className="relative w-full h-full">
                <FileText className="h-8 w-8 text-muted-foreground" />
              </div>
            )
          ) : isImage ? (
            <img
              src={fileUrl}
              alt={fileName}
              className="w-full h-full object-cover"
              onError={() => handleError('Failed to load image')}
            />
          ) : (
            <FileText className="h-8 w-8 text-muted-foreground" />
          )}
        </div>

        <div className="flex-1">
          <h4 className="font-medium text-sm">{fileName}</h4>
          <p className="text-xs text-muted-foreground mt-1">
            Uploaded {format(new Date(uploadedAt), 'PPp')}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs
              ${status === 'completed' ? 'bg-green-100 text-green-800' :
                status === 'processing' ? 'bg-blue-100 text-blue-800' :
                status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'}`}
            >
              {status}
            </span>
            {error && (
              <span className="inline-flex items-center gap-1 text-xs text-destructive">
                <AlertCircle className="h-3 w-3" />
                {error}
              </span>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
};

export default DocumentPreview;