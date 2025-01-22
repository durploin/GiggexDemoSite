import { FC, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDocumentUpload } from '@/hooks/use-document-upload';
import { documentUploadSchema, DocumentType, DocumentUploadInput } from '@/types/documents';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Loader2, FileText, CheckCircle2, AlertCircle } from 'lucide-react';

interface Props {
  documentType: DocumentType;
  categoryName: string;
}

const DocumentUploadForm: FC<Props> = ({ documentType, categoryName }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processingStatus, setProcessingStatus] = useState<'idle' | 'uploading' | 'processing' | 'complete' | 'error'>('idle');
  const [extractedData, setExtractedData] = useState<any>(null);
  const { validateAndUpload, isUploading } = useDocumentUpload();

  const form = useForm<DocumentUploadInput>({
    resolver: zodResolver(documentUploadSchema),
    defaultValues: {
      documentTypeId: documentType.id,
      categoryName,
      metadata: {}
    }
  });

  const onSubmit = async (data: DocumentUploadInput) => {
    if (!selectedFile) return;

    try {
      setProcessingStatus('uploading');
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('documentTypeId', documentType.id.toString());
      formData.append('categoryName', categoryName);

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const result = await response.json();

      if (result.processingStatus === 'processing') {
        setProcessingStatus('processing');
        // Poll for processing status
        const intervalId = setInterval(async () => {
          const statusResponse = await fetch(`/api/documents/${result.documentId}/status`);
          const statusResult = await statusResponse.json();

          if (statusResult.status === 'completed') {
            setProcessingStatus('complete');
            setExtractedData(statusResult.extractedData);
            clearInterval(intervalId);
          } else if (statusResult.status === 'failed') {
            setProcessingStatus('error');
            clearInterval(intervalId);
          }
        }, 2000);
      }

      form.reset();
      setSelectedFile(null);
    } catch (error) {
      console.error('Upload failed:', error);
      setProcessingStatus('error');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload {documentType.name}</CardTitle>
        <CardDescription>
          Allowed file types: {documentType.allowedMimeTypes.join(', ')}
          <br />
          Maximum file size: {documentType.maxFileSizeMb}MB
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormItem>
              <FormLabel>Document File</FormLabel>
              <FormControl>
                <Input
                  type="file"
                  accept={documentType.allowedMimeTypes.join(',')}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setSelectedFile(file);
                      form.setValue('file', file);
                      setProcessingStatus('idle');
                      setExtractedData(null);
                    }
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>

            {processingStatus !== 'idle' && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center gap-2">
                  {processingStatus === 'uploading' && <Loader2 className="h-4 w-4 animate-spin" />}
                  {processingStatus === 'processing' && <FileText className="h-4 w-4 text-blue-500" />}
                  {processingStatus === 'complete' && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                  {processingStatus === 'error' && <AlertCircle className="h-4 w-4 text-red-500" />}
                  <span>
                    {processingStatus === 'uploading' && 'Uploading...'}
                    {processingStatus === 'processing' && 'Processing document...'}
                    {processingStatus === 'complete' && 'Processing complete'}
                    {processingStatus === 'error' && 'Error processing document'}
                  </span>
                </div>
                <Progress value={uploadProgress} className="w-full" />
              </div>
            )}

            {extractedData && (
              <Alert>
                <AlertDescription>
                  <pre className="mt-2 w-full overflow-auto text-sm">
                    {JSON.stringify(extractedData, null, 2)}
                  </pre>
                </AlertDescription>
              </Alert>
            )}

            <Button type="submit" disabled={isUploading || !selectedFile}>
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                'Upload Document'
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};

export default DocumentUploadForm;