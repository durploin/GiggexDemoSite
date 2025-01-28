import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Category {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
}

export default function Documents() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { toast } = useToast();

  const { data: categories, isLoading } = useQuery<Category[]>({
    queryKey: ["/api/credential-categories"],
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', 'driver_lic');
      formData.append('documentTypeId', '1');  // ID for driver's license doc type

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Document uploaded",
        description: "Your driver's license has been uploaded successfully.",
      });
      setSelectedFile(null);
      // Clear the file input
      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload document",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    try {
      await uploadMutation.mutateAsync(selectedFile);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  return (
    <div className="container mx-auto max-w-7xl py-6">
      <Card>
        <CardContent className="pt-6">
          <Stepper>
            {categories?.map((category) => (
              <Step
                key={category.id}
                title={category.name}
                description={category.description || undefined}
                isActive={category.required}
                hasSubSteps={category.name === "Personal Information"}
              >
                {category.name === "Personal Information" && (
                  <div className="space-y-4">
                    <Step 
                      title="Driver's License"
                      description="Upload your current driver's license"
                      isActive={true}
                    >
                      <div className="mt-4 space-y-4">
                        <div className="flex items-center gap-4">
                          <div className="flex-1">
                            <Input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png"
                              onChange={handleFileSelect}
                              placeholder="Upload Driver's License"
                            />
                          </div>
                          <Button 
                            variant="outline" 
                            disabled={!selectedFile || uploadMutation.isPending}
                            onClick={handleUpload}
                          >
                            {uploadMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Uploading...
                              </>
                            ) : (
                              <>
                                <Upload className="h-4 w-4 mr-2" />
                                Upload
                              </>
                            )}
                          </Button>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Supported formats: PDF, JPEG, PNG
                        </p>
                      </div>
                    </Step>
                  </div>
                )}
              </Step>
            ))}
          </Stepper>
        </CardContent>
      </Card>
    </div>
  );
}