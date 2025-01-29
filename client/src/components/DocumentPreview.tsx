import { FC, useState } from 'react';
import { Document, Page } from 'react-pdf';
import { FileText, FileImage, Upload, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { Card } from './ui/card';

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
  const [numPages, setNumPages] = useState<number>();
  const [error, setError] = useState<Error | null>(null);

  console.log('DocumentPreview props:', {
    id,
    fileName,
    fileUrl,
    uploadedAt,
    status,
    mimeType
  });

  const isPDF = mimeType === 'application/pdf';
  const isImage = mimeType.startsWith('image/');
  const isDoc = mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  if (!fileUrl) {
    console.error('No fileUrl provided for document:', fileName);
    return null;
  }

  return (
    <Card className="p-4 mt-4">
      <div className="flex items-start gap-4">
        <div className="w-24 h-24 border rounded-md overflow-hidden flex items-center justify-center bg-muted">
          {isPDF && fileUrl ? (
            <Document
              file={fileUrl}
              onLoadSuccess={({ numPages }) => setNumPages(numPages)}
              onLoadError={(error) => {
                console.error('PDF load error:', error);
                setError(error);
              }}
              loading={<Upload className="h-8 w-8 animate-spin text-muted-foreground" />}
              error={<AlertCircle className="h-8 w-8 text-destructive" />}
            >
              <Page
                pageNumber={1}
                width={96}
                renderAnnotationLayer={false}
                renderTextLayer={false}
              />
            </Document>
          ) : isImage && fileUrl ? (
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