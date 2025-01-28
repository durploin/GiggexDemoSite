import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Upload, ChevronDown, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

interface DocumentType {
  id: number;
  name: string;
  code: string;
  category_id: number;
  required: boolean;
}

interface Category {
  id: number;
  name: string;
  description: string;
  required: boolean;
  display_order: number;
}

// List of allowed file types from driverLicenseProcessing.ts
const ALLOWED_DRIVER_LICENSE_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png'
];

export default function Documents() {
  const { data: categories } = useQuery<Category[]>({
    queryKey: ['/api/credential-categories'],
  });

  const { data: documentTypes } = useQuery<DocumentType[]>({
    queryKey: ['/api/document-types'],
  });

  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<number[]>([]);

  const handleFileUpload = async (documentTypeId: number, documentType: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // For driver's license, validate mime type
    if (documentType === 'driver_lic' && !ALLOWED_DRIVER_LICENSE_TYPES.includes(file.type)) {
      toast.toast({
        variant: "destructive",
        title: "Invalid file type",
        description: "Driver's license must be PDF, DOCX, JPEG, or PNG",
      });
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentTypeId', documentTypeId.toString());
    formData.append('documentType', documentType);

    try {
      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const data = await response.json();

      toast.toast({
        title: "Document uploaded successfully",
        description: "Your document has been uploaded and is being processed.",
      });

      // Fetch the processed content
      const contentResponse = await fetch(`/api/documents/${data.documentId}/content`);
      const contentData = await contentResponse.json();
      console.log("Received document data:", contentData);

      if (contentData.metadata?.extractedData) {
        console.log("Extracted data:", contentData.metadata.extractedData);
      }

    } catch (error) {
      toast.toast({
        variant: "destructive",
        title: "Upload failed",
        description: "There was an error uploading your document.",
      });
    } finally {
      setUploading(false);
    }
  };

  const toggleCategory = (categoryId: number) => {
    setExpandedCategories(prev => 
      prev.includes(categoryId)
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  // Sort categories by display_order
  const sortedCategories = [...(categories || [])].sort((a, b) => 
    a.display_order - b.display_order
  );

  return (
    <div className="container mx-auto max-w-7xl">
      <Card>
        <CardContent className="pt-6">
          <Stepper>
            {sortedCategories.map((category) => {
              const categoryDocTypes = documentTypes?.filter(
                docType => docType.category_id === category.id
              );
              const isExpanded = expandedCategories.includes(category.id);

              return (
                <Step
                  key={category.id}
                  title={category.name}
                  description={category.description}
                  isActive={category.required}
                >
                  <div className="flex items-center justify-between gap-2 cursor-pointer" onClick={() => toggleCategory(category.id)}>
                    <div className="flex items-center gap-2">
                      <span>{category.name}</span>
                      {categoryDocTypes?.length > 0 && (
                        isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 space-y-4">
                      {category.name === 'Personal Information' && (
                        <div className="space-y-2">
                          <h3 className="text-sm font-medium">Driver's License</h3>
                          <div className="flex items-center gap-4">
                            <input
                              type="file"
                              id="driver-license-upload"
                              className="hidden"
                              accept=".pdf,.docx,.jpg,.jpeg,.png"
                              onChange={(e) => {
                                const licenseDocType = documentTypes?.find(dt => dt.code === 'driver_lic');
                                if (licenseDocType) {
                                  handleFileUpload(licenseDocType.id, 'driver_lic', e);
                                }
                              }}
                            />
                            <Button 
                              variant="outline" 
                              size="sm"
                              disabled={uploading}
                              onClick={() => document.getElementById('driver-license-upload')?.click()}
                            >
                              <Upload className="w-4 h-4 mr-2" />
                              {uploading ? "Uploading..." : "Upload Driver's License"}
                            </Button>
                          </div>
                        </div>
                      )}

                      {categoryDocTypes?.filter(dt => dt.code !== 'driver_lic').map(docType => (
                        <div key={docType.id} className="space-y-2">
                          <h3 className="text-sm font-medium">{docType.name}</h3>
                          <div className="flex items-center gap-4">
                            <input
                              type="file"
                              id={`file-${docType.id}`}
                              className="hidden"
                              accept={docType.code === 'driver_lic' ? ".pdf,.docx,.jpg,.jpeg,.png" : "image/*,.pdf"}
                              onChange={(e) => handleFileUpload(docType.id, docType.code, e)}
                            />
                            <Button 
                              variant="outline" 
                              size="sm"
                              disabled={uploading}
                              onClick={() => document.getElementById(`file-${docType.id}`)?.click()}
                            >
                              <Upload className="w-4 h-4 mr-2" />
                              {uploading ? "Uploading..." : `Upload ${docType.name}`}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Step>
              );
            })}
          </Stepper>
        </CardContent>
      </Card>
    </div>
  );
}