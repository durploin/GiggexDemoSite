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
}

export const DocumentPreview: FC<DocumentPreviewProps> = ({
  id,
  fileName,
  fileUrl,
  uploadedAt,
  status,
  mimeType
}) => {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const isPDF = mimeType === 'application/pdf';
  const isImage = mimeType.startsWith('image/');

  if (!fileUrl) {
    console.error('No fileUrl provided for document:', fileName);
    return null;
  }

  return (
    <Card className="p-4 mt-4">
      <div className="flex items-start gap-4">
        <div className="w-24 h-24 border rounded-md overflow-hidden flex items-center justify-center bg-muted">
          {isPDF ? (
            thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={fileName}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="relative w-full h-full">
                <PdfThumbnail
                  url={fileUrl}
                  width={96}
                  onThumbnailGenerated={setThumbnailUrl}
                />
                <Upload className="h-8 w-8 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />
              </div>
            )
          ) : isImage ? (
            <img
              src={fileUrl}
              alt={fileName}
              className="w-full h-full object-cover"
              onError={(e) => {
                console.error('Image load error:', e);
                setError(new Error('Failed to load image'));
              }}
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
                'bg-red-100 text-red-800'}`}
            >
              {status}
            </span>
            {error && (
              <span className="text-xs text-destructive">
                Failed to load preview
              </span>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
};

export default DocumentPreview;