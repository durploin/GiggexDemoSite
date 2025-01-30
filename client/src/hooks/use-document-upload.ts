import { useMutation } from "@tanstack/react-query";
import { DocumentUploadInput, DocumentType, isValidFileType, isValidFileSize } from "@/types/documents";
import { useToast } from "@/hooks/use-toast";
import { pdfjs } from 'react-pdf';

// Set pdf.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;

interface UseDocumentUploadOptions {
  onSuccess?: (response: { documentId: string }) => void;
  onError?: (error: Error) => void;
  onUploadProgress?: (progress: number) => void;
}

export function useDocumentUpload(options: UseDocumentUploadOptions = {}) {
  const { toast } = useToast();

  async function generatePDFThumbnail(file: File): Promise<File | null> {
    if (file.type !== 'application/pdf') return null;

    try {
      // Load the PDF
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument(arrayBuffer).promise;
      const page = await pdf.getPage(1);

      // Create canvas and set dimensions
      const canvas = document.createElement('canvas');
      const scale = 0.5;
      const viewport = page.getViewport({ scale });
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      // Render PDF page to canvas
      await page.render({
        canvasContext: canvas.getContext('2d')!,
        viewport
      }).promise;

      // Convert canvas to blob
      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((blob) => resolve(blob!), 'image/png');
      });

      // Create file from blob
      const thumbnailFileName = file.name.replace('.pdf', '_thumb.png');
      return new File([blob], thumbnailFileName, { type: 'image/png' });
    } catch (error) {
      console.error('Error generating thumbnail:', error);
      return null;
    }
  }

  const uploadMutation = useMutation({
    mutationFn: async ({ file, documentTypeId, metadata }: DocumentUploadInput) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentTypeId", documentTypeId.toString());
      formData.append("metadata", JSON.stringify(metadata));

      // Generate and append thumbnail if PDF
      if (file.type === 'application/pdf') {
        const thumbnail = await generatePDFThumbnail(file);
        if (thumbnail) {
          formData.append("thumbnail", thumbnail);
        }
      }

      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const progress = Math.round((event.loaded / event.total) * 100);
            options.onUploadProgress?.(progress);
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const response = JSON.parse(xhr.responseText);
              resolve(response);
            } catch (error) {
              reject(new Error("Invalid response format"));
            }
          } else {
            reject(new Error(xhr.responseText || "Upload failed"));
          }
        };

        xhr.onerror = () => {
          reject(new Error("Network error"));
        };

        xhr.open("POST", "/api/documents/upload");
        xhr.withCredentials = true;
        xhr.send(formData);
      });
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
    // Validate file type
    if (!isValidFileType(input.file, documentType.allowedMimeTypes)) {
      throw new Error(
        `Invalid file type. Allowed types: ${documentType.allowedMimeTypes.join(
          ", "
        )}`
      );
    }

    // Validate file size
    if (!isValidFileSize(input.file, documentType.maxFileSizeMb)) {
      throw new Error(
        `File too large. Maximum size: ${documentType.maxFileSizeMb}MB`
      );
    }

    // Upload the document
    return uploadMutation.mutateAsync(input);
  };

  return {
    validateAndUpload,
    isUploading: uploadMutation.isPending,
    error: uploadMutation.error,
  };
}