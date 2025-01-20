import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { FileWarning } from "lucide-react";
import { documentTypeEnum } from "@db/schema";
import { DocumentAnalysisModal } from "./DocumentAnalysisModal";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_FILE_TYPES = [
  "application/pdf",
  "application/msword", // .doc
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
  "image/jpeg",
  "image/png",
  "image/gif"
];

const documentUploadSchema = z.object({
  documentType: z.enum(documentTypeEnum.enumValues),
  file: z
    .custom<FileList>()
    .refine((files) => files?.length === 1, "Please select a file")
    .refine(
      (files) => files?.[0]?.size <= MAX_FILE_SIZE,
      `Max file size is 5MB`
    )
    .refine(
      (files) => ACCEPTED_FILE_TYPES.includes(files?.[0]?.type),
      "Only PDF, Word documents, and images (JPEG, PNG, GIF) are accepted"
    ),
});

type DocumentUploadFormProps = {
  credentialId: number;
  onSuccess: () => void;
  onCancel: () => void;
};

export default function DocumentUploadForm({ credentialId, onSuccess, onCancel }: DocumentUploadFormProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [analysisModalOpen, setAnalysisModalOpen] = useState(false);
  const [analysisData, setAnalysisData] = useState<any>(null);
  const { toast } = useToast();

  const form = useForm<z.infer<typeof documentUploadSchema>>({
    resolver: zodResolver(documentUploadSchema),
  });

  const onSubmit = async (data: z.infer<typeof documentUploadSchema>) => {
    try {
      setIsUploading(true);
      const file = data.file[0];

      // Create FormData and append file and metadata
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', data.documentType);

      const response = await fetch(`/api/credentials/${credentialId}/documents`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const result = await response.json();

      toast({
        title: "Success",
        description: "Document uploaded successfully",
      });

      // Show analysis modal if OCR results are available
      if (result.ocrSummary) {
        setAnalysisData(result.ocrSummary);
        setAnalysisModalOpen(true);
      } else {
        // If no OCR results, close the dialog immediately
        onSuccess();
        onCancel(); // Close the dialog
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to upload document",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleCancel = () => {
    if (!isUploading) {
      onCancel();
    }
  };

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="documentType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Document Type</FormLabel>
                <FormControl>
                  <select
                    className="w-full p-2 border rounded"
                    {...field}
                  >
                    <option value="">Select document type</option>
                    {documentTypeEnum.enumValues.map((type) => (
                      <option key={type} value={type}>
                        {type.charAt(0).toUpperCase() + type.slice(1).replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="file"
            render={({ field: { onChange }, ...field }) => (
              <FormItem>
                <FormLabel>File</FormLabel>
                <FormControl>
                  <Input
                    type="file"
                    accept=".pdf,.doc,.docx,image/jpeg,image/png,image/gif"
                    onChange={(e) => onChange(e.target.files)}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="text-xs text-muted-foreground">
            <FileWarning className="inline-block w-3 h-3 mr-1" />
            Accepted file types: PDF, Word documents (.doc, .docx), and images (JPEG, PNG, GIF)
            <br />
            Maximum file size: 5MB
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isUploading}>
              {isUploading ? "Uploading..." : "Upload"}
            </Button>
          </div>
        </form>
      </Form>

      <DocumentAnalysisModal
        isOpen={analysisModalOpen}
        onClose={() => {
          setAnalysisModalOpen(false);
          onSuccess();
          onCancel(); // Close the dialog after closing analysis modal
        }}
        analysisData={analysisData}
      />
    </>
  );
}