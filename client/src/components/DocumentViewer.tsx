import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';

interface Document {
  id: number;
  fileName: string;
  fileUrl: string;
}

interface DocumentViewerProps {
  documentTypeId: number;
}

const DocumentViewer: FC<DocumentViewerProps> = ({ documentTypeId }) => {
  const { data: documents = [] } = useQuery<Document[]>({
    queryKey: [`/api/documents/type/${documentTypeId}`],
  });

  if (documents.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {documents.map((doc) => (
        <div key={doc.id} className="border p-4 rounded-md">
          <p className="text-sm text-gray-600">{doc.fileName}</p>
          {doc.fileUrl && (
            <a 
              href={doc.fileUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline text-sm"
            >
              View Document
            </a>
          )}
        </div>
      ))}
    </div>
  );
};

export default DocumentViewer;