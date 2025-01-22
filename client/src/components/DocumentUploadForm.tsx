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
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';

interface Props {
  documentType: DocumentType;
}

const DocumentUploadForm: FC<Props> = ({ documentType }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { validateAndUpload, isUploading } = useDocumentUpload();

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
      await validateAndUpload({
        ...data,
        file: selectedFile
      }, documentType);

      // Reset form on success
      form.reset();
      setSelectedFile(null);
    } catch (error) {
      // Error handling is done in the hook
      console.error('Upload failed:', error);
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
                    }
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>

            {/* Render metadata fields based on document type requirements */}
            {Object.entries(documentType.requiredMetadataFields).map(([fieldName, field]) => (
              <FormField
                key={fieldName}
                control={form.control}
                name={`metadata.${fieldName}`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{fieldName.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</FormLabel>
                    <FormControl>
                      <Input
                        type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : 'text'}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}

            <Button type="submit" disabled={isUploading}>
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