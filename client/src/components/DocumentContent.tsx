import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2 } from 'lucide-react';

interface Props {
  documentId: string;
}

const DocumentContent: FC<Props> = ({ documentId }) => {
  const { data, isLoading, error } = useQuery({
    queryKey: [`/api/documents/${documentId}/content`],
    enabled: !!documentId,
  });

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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Document Content</CardTitle>
        <CardDescription>
          Processed at: {new Date(data.processedAt).toLocaleString()}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {data.content && (
          <div>
            <h3 className="font-semibold mb-2">Extracted Text</h3>
            <pre className="whitespace-pre-wrap bg-muted p-4 rounded-md text-sm">
              {data.content}
            </pre>
          </div>
        )}
        
        {data.tables && data.tables.length > 0 && (
          <div>
            <h3 className="font-semibold mb-2">Tables</h3>
            <div className="overflow-x-auto">
              {data.tables.map((table: any, index: number) => (
                <div key={index} className="mb-4">
                  <table className="min-w-full divide-y divide-border">
                    <tbody>
                      {table.cells.map((cell: any, cellIndex: number) => (
                        <tr key={cellIndex}>
                          <td className="px-4 py-2 text-sm">
                            {cell.content}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.keyValuePairs && data.keyValuePairs.length > 0 && (
          <div>
            <h3 className="font-semibold mb-2">Key-Value Pairs</h3>
            <div className="grid grid-cols-2 gap-2">
              {data.keyValuePairs.map((pair: any, index: number) => (
                <div key={index} className="contents">
                  <div className="bg-muted px-3 py-2 rounded-md">{pair.key?.content || 'N/A'}</div>
                  <div className="bg-muted px-3 py-2 rounded-md">{pair.value?.content || 'N/A'}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default DocumentContent;
