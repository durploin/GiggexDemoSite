import { FC, useState } from 'react';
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
import DocumentContent from './DocumentContent';

interface Props {
  documentType: DocumentType;
  categoryName: string;
}

const DocumentUploadForm: FC<Props> = ({ documentType, categoryName }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processingStatus, setProcessingStatus] = useState<'idle' | 'uploading' | 'complete' | 'error'>('idle');
  const [uploadedDocumentId, setUploadedDocumentId] = useState<string | null>(null);

  const { validateAndUpload, isUploading } = useDocumentUpload({
    onUploadProgress: (progress) => {
      setUploadProgress(progress);
    },
    onSuccess: (result) => {
      setProcessingStatus('complete');
      setUploadProgress(100);
      if (result.documentId) {
        setUploadedDocumentId(result.documentId);
      }
    },
    onError: () => {
      setProcessingStatus('error');
      setUploadProgress(0);
    }
  });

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
      setUploadProgress(0);

      await validateAndUpload({
        ...data,
        file: selectedFile
      }, documentType);

      form.reset();
      setSelectedFile(null);
    } catch (error) {
      console.error('Upload failed:', error);
      setProcessingStatus('error');
    }
  };

  return (
    <div className="space-y-6">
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
                    {processingStatus === 'complete' && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                    {processingStatus === 'error' && <AlertCircle className="h-4 w-4 text-red-500" />}
                    <span>
                      {processingStatus === 'uploading' && 'Uploading...'}
                      {processingStatus === 'complete' && 'Upload complete'}
                      {processingStatus === 'error' && 'Error uploading document'}
                    </span>
                  </div>
                  {uploadProgress > 0 && (
                    <Progress value={uploadProgress} className="w-full" />
                  )}
                </div>
              )}

              <Button
                type="submit"
                disabled={isUploading || !selectedFile || processingStatus === 'uploading'}
              >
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

      {uploadedDocumentId && processingStatus === 'complete' && (
        <DocumentContent documentId={uploadedDocumentId} />
      )}
    </div>
  );
};

export default DocumentUploadForm;