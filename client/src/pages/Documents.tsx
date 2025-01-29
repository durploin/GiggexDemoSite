import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Upload, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Category {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
}

export default function Documents() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { toast } = useToast();
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});

  const { data: categories, isLoading } = useQuery<Category[]>({
    queryKey: ["/api/credential-categories"],
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', 'driver_lic');
      formData.append('documentTypeId', '1');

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

  const toggleStep = (stepId: string) => {
    setExpandedSteps(prev => ({
      ...prev,
      [stepId]: !prev[stepId]
    }));
  };

  return (
    <div className="container mx-auto max-w-7xl py-4">
      <Card>
        <CardContent className="pt-4">
          <Stepper>
            {categories?.map((category) => (
              <Step
                key={category.id}
                title={category.name}
                isActive={category.required}
                hasSubSteps={category.name === "Personal Information"}
              >
                <div 
                  className="flex justify-between items-center cursor-pointer py-2"
                  onClick={() => toggleStep(category.id.toString())}
                >
                  <span className="text-sm font-medium">{category.name}</span>
                  {expandedSteps[category.id.toString()] ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </div>
                <div className={cn(
                  "overflow-hidden transition-all duration-300",
                  expandedSteps[category.id.toString()] ? "max-h-[1000px]" : "max-h-0"
                )}>
                  {category.name === "Personal Information" && (
                    <div className="space-y-2">
                      <Step 
                        title="Driver's License"
                        isActive={true}
                      >
                        <div className="mt-2 space-y-2">
                          <p className="text-sm">Upload your current driver's license</p>
                          <div className="flex items-center gap-2">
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
                          <p className="text-xs text-muted-foreground">
                            Supported formats: PDF, JPEG, PNG
                          </p>
                        </div>
                      </Step>
                    </div>
                  )}
                </div>
              </Step>
            ))}
          </Stepper>
        </CardContent>
      </Card>
    </div>
  );
}