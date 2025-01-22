import { FC, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Loader2, FileText, CheckCircle2, AlertCircle } from 'lucide-react';

const documentUploadSchema = z.object({
  file: z.instanceof(File).optional(),
  documentTypeId: z.number(),
  categoryName: z.string()
});

type DocumentUploadInput = z.infer<typeof documentUploadSchema>;

interface DocumentType {
  id: number;
  name: string;
  allowedMimeTypes: string[];
  maxFileSizeMb: number;
}

interface Props {
  documentType: DocumentType;
  categoryName: string;
}

const DocumentUploadForm: FC<Props> = ({ documentType, categoryName }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processingStatus, setProcessingStatus] = useState<'idle' | 'uploading' | 'processing' | 'complete' | 'error'>('idle');
  const [extractedData, setExtractedData] = useState<any>(null);

  const form = useForm<DocumentUploadInput>({
    resolver: zodResolver(documentUploadSchema),
    defaultValues: {
      documentTypeId: documentType.id,
      categoryName: categoryName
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

      const xhr = new XMLHttpRequest();
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const progress = (event.loaded / event.total) * 100;
          setUploadProgress(progress);
        }
      };

      xhr.onload = async () => {
        if (xhr.status === 200) {
          try {
            const result = JSON.parse(xhr.responseText);

            if (result.processingStatus === 'processing') {
              setProcessingStatus('processing');
              // Poll for processing status
              const intervalId = setInterval(async () => {
                try {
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
                } catch (error) {
                  console.error('Error checking status:', error);
                  setProcessingStatus('error');
                  clearInterval(intervalId);
                }
              }, 2000);
            }
          } catch (error) {
            console.error('Error parsing response:', error);
            setProcessingStatus('error');
          }
        } else {
          setProcessingStatus('error');
        }
      };

      xhr.onerror = () => {
        setProcessingStatus('error');
      };

      xhr.open('POST', '/api/documents/upload');
      xhr.send(formData);

    } catch (error) {
      console.error('Upload failed:', error);
      setProcessingStatus('error');
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">{documentType.name}</CardTitle>
        <CardDescription>
          Allowed file types: {documentType.allowedMimeTypes.join(', ')}
          <br />
          Maximum file size: {documentType.maxFileSizeMb}MB
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="file"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Upload Document</FormLabel>
                  <FormControl>
                    <Input
                      type="file"
                      accept={documentType.allowedMimeTypes.join(',')}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          if (file.size > documentType.maxFileSizeMb * 1024 * 1024) {
                            form.setError('file', {
                              message: `File size must be less than ${documentType.maxFileSizeMb}MB`
                            });
                            return;
                          }
                          setSelectedFile(file);
                          field.onChange(file);
                          setProcessingStatus('idle');
                          setExtractedData(null);
                          setUploadProgress(0);
                        }
                      }}
                      className="file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {processingStatus !== 'idle' && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center gap-2">
                  {processingStatus === 'uploading' && <Loader2 className="h-4 w-4 animate-spin" />}
                  {processingStatus === 'processing' && <FileText className="h-4 w-4 text-blue-500" />}
                  {processingStatus === 'complete' && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                  {processingStatus === 'error' && <AlertCircle className="h-4 w-4 text-red-500" />}
                  <span className="text-sm">
                    {processingStatus === 'uploading' && 'Uploading document...'}
                    {processingStatus === 'processing' && 'Processing document...'}
                    {processingStatus === 'complete' && 'Document processed successfully'}
                    {processingStatus === 'error' && 'Error processing document'}
                  </span>
                </div>
                <Progress value={uploadProgress} className="w-full" />
              </div>
            )}

            {extractedData && (
              <Alert>
                <AlertDescription>
                  <pre className="mt-2 w-full overflow-auto text-sm whitespace-pre-wrap">
                    {JSON.stringify(extractedData, null, 2)}
                  </pre>
                </AlertDescription>
              </Alert>
            )}

            <Button
              type="submit"
              disabled={!selectedFile || processingStatus === 'uploading' || processingStatus === 'processing'}
              className="w-full"
            >
              {processingStatus === 'uploading' || processingStatus === 'processing' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {processingStatus === 'uploading' ? 'Uploading...' : 'Processing...'}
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