import { FC, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import DocumentUploadForm from '@/components/DocumentUploadForm';
import DocumentViewer from '@/components/DocumentViewer';
import { Button } from '@/components/ui/button';
import { Upload, Loader2 } from 'lucide-react';
import { Input } from "@/components/ui/input"; 
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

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
  const { toast } = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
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

  const { data: documentTypes = [] } = useQuery<DocumentType[]>({
    queryKey: ['/api/document-types'],
    onSuccess: (data) => {
      console.log('Fetched document types:', data);
    },
    onError: (error) => {
      console.error('Error fetching document types:', error);
    }
  });

  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const handleFileUpload = async () => {
    if (!selectedFile) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Please select a file first",
      });
      return;
    }

    // Find the license document type
    const licenseDocType = documentTypes.find(dt => dt.code === 'driver_lic');
    if (!licenseDocType) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "License document type not found in the system",
      });
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('document_type_id', licenseDocType.id.toString());
      formData.append('metadata', JSON.stringify({
        type: 'drivers_license',
        category: 'personal_information'
      }));

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = await response.json();
      await handleUploadSuccess(data.documentId);

      toast({
        title: "Success",
        description: "Driver's license uploaded successfully",
      });
      setSelectedFile(null);
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to upload file",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleUploadSuccess = async (documentId: string) => {
    try {
      const response = await fetch(`/api/documents/${documentId}/content`);
      if (!response.ok) throw new Error('Failed to fetch document data');

      const data = await response.json();
      console.log('Received document data:', data);

      const extractedData = data.extractedData || {};
      console.log('Extracted data:', extractedData);

      setPersonalInfo(prev => ({
        ...prev,
        firstName: extractedData.firstName || '',
        middleName: extractedData.middleName || '',
        lastName: extractedData.lastName || '',
        dateOfBirth: extractedData.dateOfBirth || '',
        address1: extractedData.streetAddress || '',
        address2: '',
        city: extractedData.city || '',
        state: extractedData.state || '',
        zipCode: extractedData.zipCode || '',
        licenseNumber: extractedData.documentNumber || '',
      }));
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
                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <Label htmlFor="license-file" className="text-sm mb-2 block">
                      Select your Driver License file
                    </Label>
                    <input
                      id="license-file"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  <Button 
                    variant="outline" 
                    className="mt-6"
                    onClick={handleFileUpload}
                    disabled={!selectedFile || isUploading}
                  >
                    {isUploading ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 mr-2" />
                    )}
                    {isUploading ? 'Uploading...' : 'Upload Driver\'s License'}
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div className="space-y-0.5">
                      <Label htmlFor="firstName" className="text-xs">First Name</Label>
                      <Input
                        id="firstName"
                        value={personalInfo.firstName}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, firstName: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <Label htmlFor="middleName" className="text-xs">Middle Name</Label>
                      <Input
                        id="middleName"
                        value={personalInfo.middleName}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, middleName: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <Label htmlFor="lastName" className="text-xs">Last Name</Label>
                      <Input
                        id="lastName"
                        value={personalInfo.lastName}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, lastName: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <Label htmlFor="dateOfBirth" className="text-xs">Date of Birth</Label>
                      <Input
                        id="dateOfBirth"
                        value={personalInfo.dateOfBirth}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, dateOfBirth: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <Label htmlFor="licenseNumber" className="text-xs">License Number</Label>
                      <Input
                        id="licenseNumber"
                        value={personalInfo.licenseNumber}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, licenseNumber: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-0.5">
                      <Label htmlFor="address1" className="text-xs">Address 1</Label>
                      <Input
                        id="address1"
                        value={personalInfo.address1}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, address1: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <Label htmlFor="address2" className="text-xs">Address 2</Label>
                      <Input
                        id="address2"
                        value={personalInfo.address2}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, address2: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <Label htmlFor="city" className="text-xs">City</Label>
                      <Input
                        id="city"
                        value={personalInfo.city}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, city: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-0.5">
                        <Label htmlFor="state" className="text-xs">State</Label>
                        <Input
                          id="state"
                          value={personalInfo.state}
                          onChange={(e) => setPersonalInfo(prev => ({ ...prev, state: e.target.value }))}
                          className="rounded-none h-8"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <Label htmlFor="zipCode" className="text-xs">Zip</Label>
                        <Input
                          id="zipCode"
                          value={personalInfo.zipCode}
                          onChange={(e) => setPersonalInfo(prev => ({ ...prev, zipCode: e.target.value }))}
                          className="rounded-none h-8"
                        />
                      </div>
                    </div>
                  </div>
                </div>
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