import { useMutation } from "@tanstack/react-query";
import { DocumentUploadInput, DocumentType, isValidFileType, isValidFileSize, generateMetadataSchema } from "@/types/documents";
import { useToast } from "@/hooks/use-toast";

interface UseDocumentUploadOptions {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

export function useDocumentUpload(options: UseDocumentUploadOptions = {}) {
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async ({ file, documentTypeId, metadata }: DocumentUploadInput) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentTypeId", documentTypeId.toString());
      formData.append("metadata", JSON.stringify(metadata));

      const response = await fetch("/api/documents/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Document uploaded successfully",
        description: "Your document has been uploaded and is being processed.",
      });
      options.onSuccess?.();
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

    // Validate metadata
    const metadataSchema = generateMetadataSchema(documentType.requiredMetadataFields);
    await metadataSchema.parseAsync(input.metadata);

    // Upload the document
    return uploadMutation.mutateAsync(input);
  };

  return {
    validateAndUpload,
    isUploading: uploadMutation.isPending,
    error: uploadMutation.error,
  };
}
