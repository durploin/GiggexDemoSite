import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const MAX_FILE_SIZE_MB = 5;

const uploadDocumentToBackend = async (file: File, type: "license" | "cv") => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("documentType", type);

  const response = await fetch("/api/documents/upload", {
    method: "POST",
    body: formData,
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return response.json(); // Returns { blobPath, fileSize, contentType }
};

export default function Documents() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeUploadType, setActiveUploadType] = useState<"license" | "cv" | null>(null);
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleSuccess = (type: "license" | "cv") => () => {
    toast({
      title: "Document uploaded",
      description: `Your ${type} has been uploaded.`
    });
    setSelectedFile(null);
    setActiveUploadType(null);
    if (fileInputRef.current?.value) {
      fileInputRef.current.value = "";
    }
    queryClient.invalidateQueries({ queryKey: ["document-url"] });
  };

  const handleError = (error: unknown) => {
    toast({
      title: "Upload failed",
      description: error instanceof Error ? error.message : "Failed to upload document",
      variant: "destructive",
    });
    setActiveUploadType(null);
  };

  const licenseMutation = useMutation({
    mutationFn: (file: File) => uploadDocumentToBackend(file, "license"),
    onSuccess: handleSuccess("license"),
    onError: handleError,
  });

  const cvMutation = useMutation({
    mutationFn: (file: File) => uploadDocumentToBackend(file, "cv"),
    onSuccess: handleSuccess("cv"),
    onError: handleError,
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: "license" | "cv") => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      toast({
        title: "File too large",
        description: `Max file size is ${MAX_FILE_SIZE_MB}MB.`,
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    setActiveUploadType(type);
  };

  const handleUpload = async (type: "license" | "cv") => {
    if (!selectedFile || activeUploadType !== type) return;
    const mutation = type === "license" ? licenseMutation : cvMutation;
    await mutation.mutateAsync(selectedFile);
  };

  return (
    <div className="container mx-auto p-8">
      <div className="space-y-8">
        <div className="space-y-4">
          <h3 className="text-lg font-medium">Driver's License</h3>
          <Input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.jpg,.jpeg,.png"
            onChange={(e) => handleFileSelect(e, "license")}
            className="max-w-sm"
          />
          <Button 
            onClick={() => handleUpload("license")} 
            disabled={!selectedFile || activeUploadType !== "license"}
          >
            Upload License
          </Button>
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-medium">CV/Resume</h3>
          <Input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            onChange={(e) => handleFileSelect(e, "cv")}
            className="max-w-sm"
          />
          <Button 
            onClick={() => handleUpload("cv")} 
            disabled={!selectedFile || activeUploadType !== "cv"}
          >
            Upload CV
          </Button>
        </div>
      </div>
    </div>
  );
}