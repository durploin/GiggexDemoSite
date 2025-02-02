import { FC, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import DocumentUploadForm from '@/components/DocumentUploadForm';
import DocumentViewer from '@/components/DocumentViewer';
import { Button } from '@/components/ui/button';
import { Upload } from 'lucide-react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const { toast } = useToast();
  const [cvData, setCVData] = useState<{
    personalInfo: {
      name: string;
      email: string;
      phone: string;
      location: string;
    };
    education: Array<{
      degree: string;
      institution: string;
      year: string;
    }>;
    workExperience: Array<{
      title: string;
      company: string;
      duration: string;
      responsibilities: string[];
    }>;
    skills: string[];
    certifications: string[];
  } | null>(null);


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

      const extractedData = data.extractedData || {};
      console.log('Extracted data:', extractedData);

      setPersonalInfo(prev => ({
        ...prev,
        firstName: extractedData.firstName || '',
        middleName: extractedData.middleName || '',
        lastName: extractedData.lastName || '',
        dateOfBirth: extractedData.dateOfBirth || '',
        address1: extractedData.address1 || '',
        address2: extractedData.address2 || '',
        city: extractedData.city || '',
        state: extractedData.state || '',
        zipCode: extractedData.zipCode || '',
        licenseNumber: extractedData.documentNumber || '',
      }));
    } catch (error) {
      console.error('Error fetching document data:', error);
    }
  };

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

  const handleCVUploadSuccess = async (documentId: string) => {
      try {
          const response = await fetch(`/api/documents/${documentId}/content`);
          if (!response.ok) throw new Error('Failed to fetch document data');
  
          const data = await response.json();
          console.log('Received CV data:', data);
  
          if (!data.metadata?.extractedData) {
              throw new Error('No CV data extracted');
          }
          
          setCVData(data.metadata.extractedData);
  
          if (data.content && data.contentType === 'application/pdf') {
            const pdfData = new Uint8Array(atob(data.content).split('').map(char => char.charCodeAt(0)));
            const blob = new Blob([pdfData], { type: 'application/pdf' });
            const blobUrl = URL.createObjectURL(blob);

            const pdfjsLib = await import('pdfjs-dist');
            pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;


            const pdf = await pdfjsLib.getDocument(blobUrl).promise;
            const page = await pdf.getPage(1);
            const viewport = page.getViewport({ scale: 0.5 });
            const canvas = document.createElement('canvas');
            const canvasContext = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            await page.render({
                canvasContext: canvasContext as any,
                viewport,
            }).promise;
             setPngUrl(canvas.toDataURL('image/png'));
        } else {
           setPngUrl(null);
        }
      } catch (error) {
          console.error('Error fetching CV data:', error);
          setCVData(null);
          toast({
              title: "Error",
              description: "Failed to process CV data",
              variant: "destructive",
          });
      }
  };

  const sortedCategories = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);

  const clearFileInput = (inputId: string) => {
    const fileInput = document.getElementById(inputId) as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'license' | 'cv') => {
    const file = e.target.files?.[0];
    if (file) {
      if (type === 'cv') {
        setCVData(null);
        setPngUrl(null);
      }
      setSelectedFile(file);
    } else {
      setSelectedFile(null);
      if (type === 'cv') {
        setCVData(null);
        setPngUrl(null);
      }
    }
  };

  const handleUploadLicense = async () => {
    if (!selectedFile) {
      toast({
        title: "No file selected",
        description: "Please select a file to upload",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('documentType', 'driver_lic');
      formData.append('documentTypeId', '49');

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = await response.json();

      if (data.documentId) {
        await handleUploadSuccess(data.documentId);
        toast({
          title: "License uploaded successfully",
          description: "Your driver's license has been uploaded and analyzed.",
        });
      }
    } catch (error) {
      console.error('Error uploading license:', error);
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload driver's license",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      setSelectedFile(null);
      clearFileInput('license-file');
    }
  };

  const handleUploadCV = async () => {
    if (!selectedFile) {
      toast({
        title: "No file selected",
        description: "Please select a file to upload",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setCVData(null);
    setPngUrl(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('documentType', 'cv');
      formData.append('documentTypeId', '50');

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = await response.json();

      if (data.documentId) {
          const pngResponse = await fetch('/api/pdf/first-page');
          const pngData = await pngResponse.json();
          if (pngData.urls && pngData.urls[0]) {
            setPngUrl(pngData.urls[0]);
          }
        await handleCVUploadSuccess(data.documentId);
        toast({
          title: "CV uploaded successfully",
          description: "Your CV has been uploaded and analyzed.",
        });
      }
    } catch (error) {
      console.error('Error uploading CV:', error);
      setCVData(null);
      setPngUrl(null);
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload CV",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      setSelectedFile(null);
      clearFileInput('cv-file');
    }
  };

  return (
    <div className="container mx-auto px-4 pt-3 pb-6">
      <Tabs defaultValue={sortedCategories[0]?.id.toString() || "1"} className="w-full">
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
            {category.name === 'Identification' ? (
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-64">
                    <Label htmlFor="license-file" className="text-sm mb-2 block">
                      Select your Driver License file
                    </Label>
                    <Input
                      id="license-file"
                      type="file"
                      accept=".pdf,.docx"
                      onChange={(e) => handleFileSelect(e, 'license')}
                      disabled={isUploading}
                    />
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleUploadLicense}
                    disabled={!selectedFile || isUploading}
                  >
                    {isUploading ? (
                      <>
                        <Upload className="h-4 w-4 mr-2 animate-spin" />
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
                        type="date"
                        value={personalInfo.dateOfBirth}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, dateOfBirth: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>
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
                      <Label htmlFor="zipCode" className="text-xs">Zip Code</Label>
                      <Input
                        id="zipCode"
                        value={personalInfo.zipCode}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, zipCode: e.target.value }))}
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
                </div>
              </div>
            ) : category.name === 'Education' ? (
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-64">
                    <Label htmlFor="cv-file" className="text-sm mb-2 block">
                      Upload your CV
                    </Label>
                    <Input
                      id="cv-file"
                      type="file"
                      accept=".pdf,.docx"
                      onChange={(e) => handleFileSelect(e, 'cv')}
                      disabled={isUploading}
                    />
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleUploadCV}
                    disabled={!selectedFile || isUploading}
                  >
                    {isUploading ? (
                      <>
                        <Upload className="h-4 w-4 mr-2 animate-spin" />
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

                {cvData && (
                  <div className="mt-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-medium mb-2">Document Preview</h3>
                      <div className="border rounded-lg p-4 bg-white">
                        <div 
                          className="w-[200px] h-[280px] overflow-hidden cursor-pointer border-[3px] border-gray-100 rounded-md hover:border-gray-200 transition-colors"
                          onClick={() => setIsDialogOpen(true)}
                        >
                          {pngUrl && (
                            <img 
                              src={pngUrl} 
                              alt="First page thumbnail" 
                              className="w-full object-cover object-top"
                              style={{ height: '200px' }}
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <Label className="text-sm mb-2 block">Parsed CV Data</Label>
                      <textarea
                        className="w-full h-96 p-4 font-mono text-sm border rounded-md"
                        value={JSON.stringify(cvData, null, 2)}
                        readOnly
                      />
                    </div>

                    {/* Full size image dialog */}
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                      <DialogContent className="max-w-4xl">
                        <DialogHeader>
                          <DialogTitle>Full Page Preview</DialogTitle>
                        </DialogHeader>
                        <div className="overflow-y-auto max-h-[80vh]">
                          {pngUrl && (
                            <img 
                              src={pngUrl} 
                              alt="Full page preview" 
                              className="w-full h-auto"
                            />
                          )}
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                )}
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