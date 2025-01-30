import { useMutation } from "@tanstack/react-query";
import { DocumentUploadInput, DocumentType, isValidFileType, isValidFileSize } from "@/types/documents";
import { useToast } from "@/hooks/use-toast";
import * as pdfjsLib from 'pdfjs-dist/webpack';

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface UseDocumentUploadOptions {
  onSuccess?: (response: { documentId: string }) => void;
  onError?: (error: Error) => void;
  onUploadProgress?: (progress: number) => void;
}

export function useDocumentUpload(options: UseDocumentUploadOptions = {}) {
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async ({ file, documentTypeId, metadata }: DocumentUploadInput) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentTypeId", documentTypeId.toString());
      formData.append("metadata", JSON.stringify(metadata));

      // Generate thumbnail for PDFs
      if (file.type === 'application/pdf') {
        try {
          const pdf = await pdfjsLib.getDocument(URL.createObjectURL(file)).promise;
          const page = await pdf.getPage(1);
          const viewport = page.getViewport({ scale: 0.5 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;

          await page.render({
            canvasContext: canvas.getContext('2d')!,
            viewport
          }).promise;

          // Convert canvas to blob
          const thumbBlob = await new Promise<Blob>((resolve) => {
            canvas.toBlob((blob) => resolve(blob!), 'image/png');
          });

          // Add thumbnail to form data with _thumb.png suffix
          formData.append('thumbnail', thumbBlob, file.name.replace('.pdf', '_thumb.png'));
        } catch (error) {
          console.error('Error generating PDF thumbnail:', error);
          // Continue with upload even if thumbnail generation fails
        }
      }

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: (response) => {
      toast({
        title: "Document uploaded successfully",
        description: "Your document has been uploaded.",
      });
      options.onSuccess?.(response);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to upload document",
        description: error.message,
        variant: "destructive",
      });
      options.onError?.(error);
    },
  });

  const validateAndUpload = async (
    input: DocumentUploadInput,
    documentType: DocumentType
  ) => {
    if (!isValidFileType(input.file, documentType.allowedMimeTypes)) {
      throw new Error(
        `Invalid file type. Allowed types: ${documentType.allowedMimeTypes.join(
          ", "
        )}`
      );
    }

    if (!isValidFileSize(input.file, documentType.maxFileSizeMb)) {
      throw new Error(
        `File too large. Maximum size: ${documentType.maxFileSizeMb}MB`
      );
    }

    return uploadMutation.mutateAsync(input);
  };

  return {
    validateAndUpload,
    isUploading: uploadMutation.isPending,
    error: uploadMutation.error,
  };
}