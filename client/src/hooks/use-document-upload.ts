import { useMutation } from "@tanstack/react-query";
import { DocumentUploadInput, DocumentType, isValidFileType, isValidFileSize } from "@/types/documents";
import { useToast } from "@/hooks/use-toast";

interface UseDocumentUploadOptions {
  onSuccess?: (response: { documentId: string; version?: number }) => void;
  onError?: (error: Error) => void;
  onUploadProgress?: (progress: number) => void;
}

export function useDocumentUpload(options: UseDocumentUploadOptions = {}) {
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async ({ file, documentTypeId, metadata }: DocumentUploadInput) => {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const formData = new FormData();
        formData.append("file", file);
        formData.append("documentTypeId", documentTypeId.toString());

        // Include version in metadata if available
        const metadataWithVersion = {
          ...metadata,
          version: metadata?.version || 1
        };
        formData.append("metadata", JSON.stringify(metadataWithVersion));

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
        description: "Your document has been uploaded and thumbnails are being generated.",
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