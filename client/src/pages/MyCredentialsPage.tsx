import { FC, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import DocumentUploadForm from '@/components/DocumentUploadForm';
import DocumentViewer from '@/components/DocumentViewer';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

interface DocumentType {
  id: number;
  name: string;
  code: string;
  categoryId: number;
  allowedMimeTypes: string[];
  maxFileSizeMb: number;
  requiresExpiration: boolean;
  requiresRenewal: boolean;
  requiredMetadataFields: Record<string, any>;
  displayOrder: number;
}

export const MyCredentialsPage: FC = () => {
  const [personalInfo, setPersonalInfo] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    address1: '',
    address2: '',
    city: '',
    state: '',
    zipCode: '',
    licenseNumber: '',
  });

  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const { data: documentTypes = [] } = useQuery<DocumentType[]>({
    queryKey: ['/api/document-types'],
  });

  const handleUploadSuccess = async (documentId: string) => {
    try {
      const response = await fetch(`/api/documents/${documentId}/content`);
      if (!response.ok) throw new Error('Failed to fetch document data');

      const data = await response.json();
      console.log('Received document data:', data);

      const extractedData = data.metadata?.extractedData || {};
      console.log('Extracted data:', extractedData);

      if (extractedData) {
        setPersonalInfo(prev => ({
          ...prev,
          firstName: extractedData.firstName || prev.firstName,
          middleName: extractedData.middleName || prev.middleName,
          lastName: extractedData.lastName || prev.lastName,
          dateOfBirth: extractedData.dateOfBirth || prev.dateOfBirth,
          address1: extractedData.address1 || prev.address1,
          address2: extractedData.address2 || prev.address2,
          city: extractedData.city || prev.city,
          state: extractedData.state || prev.state,
          zipCode: extractedData.zipCode || prev.zipCode,
          licenseNumber: extractedData.documentNumber || prev.licenseNumber,
        }));
      }
    } catch (error) {
      console.error('Error fetching document data:', error);
    }
  };

  const sortedCategories = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);
  const personalInfoCategory = sortedCategories.find(cat => cat.name === 'Personal Information');
  const defaultTabValue = personalInfoCategory?.id.toString() || "1";

  return (
    <div className="container mx-auto px-4 pt-3 pb-6">
      <Tabs defaultValue={defaultTabValue} className="w-full">
        <TabsList className="w-full h-auto flex-wrap gap-3 justify-start bg-transparent p-0 mb-0">
          {sortedCategories.map((category) => (
            <TabsTrigger
              key={category.id}
              value={category.id.toString()}
              className={cn(
                "border-2 rounded-none",
                "px-4 py-2",
                "hover:bg-accent hover:text-accent-foreground",
                "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary",
                "data-[state=active]:shadow-none",
                "transition-colors",
                "whitespace-nowrap"
              )}
            >
              {category.name}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="h-px w-full bg-border mt-3" />

        {sortedCategories.map((category) => (
          <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
            {category.name === 'Personal Information' ? (
              <div className="space-y-6">
                {/* Display document upload form for driver's license */}
                {documentTypes
                  .filter(docType => docType.code === 'driver_lic')
                  .map(docType => (
                    <div key={docType.id} className="space-y-6">
                      <DocumentUploadForm
                        documentType={docType}
                        categoryName={category.name}
                        onUploadSuccess={handleUploadSuccess}
                      />
                      <DocumentViewer documentTypeId={docType.id} />
                    </div>
                  ))}

                {/* Removed redundant manual input fields */}

              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {documentTypes
                  .filter(docType => docType.categoryId === category.id)
                  .map(docType => (
                    <div key={docType.id} className="space-y-6">
                      <DocumentUploadForm
                        documentType={docType}
                        categoryName={category.name}
                        onUploadSuccess={handleUploadSuccess}
                      />
                      <DocumentViewer documentTypeId={docType.id} />
                    </div>
                  ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;