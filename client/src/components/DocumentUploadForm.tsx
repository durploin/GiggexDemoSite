import { FC, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDocumentUpload } from '@/hooks/use-document-upload';
import { documentUploadSchema, DocumentType, DocumentUploadInput, getAllowedMimeTypes, getFileTypeDescription } from '@/types/documents';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormItem, FormMessage } from '@/components/ui/form';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

interface Props {
  documentType: DocumentType;
  categoryName: string;
  onUploadSuccess?: (documentId: string) => void;
}

const DocumentUploadForm: FC<Props> = ({ documentType, categoryName, onUploadSuccess }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processingStatus, setProcessingStatus] = useState<'idle' | 'uploading' | 'complete' | 'error'>('idle');

  const { validateAndUpload, isUploading } = useDocumentUpload({
    onUploadProgress: (progress) => {
      setUploadProgress(progress);
    },
    onSuccess: (result) => {
      setProcessingStatus('complete');
      setUploadProgress(100);
      if (result.documentId) {
        onUploadSuccess?.(result.documentId.toString());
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

  // Get allowed MIME types based on document type
  const allowedMimeTypes = getAllowedMimeTypes(documentType.code);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-4">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormItem>
                <FormControl>
                  <Input
                    type="file"
                    accept={allowedMimeTypes.join(',')}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setSelectedFile(file);
                        form.setValue('file', file);
                        setProcessingStatus('idle');
                      }
                    }}
                    placeholder={`Click here to select your ${documentType.name.toLowerCase()} file`}
                    className="cursor-pointer"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>

              <div className="text-xs text-muted-foreground space-y-1">
                <p>allowed file types: {getFileTypeDescription(documentType.code)}</p>
                <p>max. size: {documentType.maxFileSizeMb}MB</p>
              </div>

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
    </div>
  );
};

export default DocumentUploadForm;