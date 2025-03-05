import { FC, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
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
import { Card } from "@/components/ui/card";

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

interface Education {
  degree: string;
  institution: string;
  year: string;
  location?: string;
  specialization?: string;
  type?: string;
}

interface WorkExperience {
  title: string;
  organization: string;
  location?: string;
  department?: string;
  duration: string;
  responsibilities: string[];
  achievements?: string[];
}

interface Certification {
  name: string;
  issuingBody: string;
  number: string;
  issuedDate: string;
  expiryDate: string;
  status: 'Active' | 'Expired';
  type: 'certification' | 'license';
}

export const MyCredentialsPage: FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const { toast } = useToast();
  const [cvData, setCVData] = useState<{
    identification: {
      firstName: string;
      lastName: string;
      address1: string;
      city: string;
      state: string;
      zipCode: string;
      email: string;
      phone: string;
    };
    education: Education[];
    workExperience: WorkExperience[];
    certifications: Certification[];
    immigration: {
      visaStatus: string;
      workAuthorization?: {
        type: string;
        number: string;
        validFrom: string;
        validTo: string;
      };
    };
  } | null>(null);

  const [personalInfo, setPersonalInfo] = useState({
    firstName: '',
    lastName: '',
    address1: '',
    city: '',
    state: '',
    zipCode: '',
  });

  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const { data: documentTypes = [] } = useQuery<DocumentType[]>({
    queryKey: ['/api/document-types'],
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCVData(null);
      setPngUrl(null);
      setSelectedFile(file);
    } else {
      setSelectedFile(null);
      setCVData(null);
      setPngUrl(null);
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

  const handleCVUploadSuccess = async (documentId: string) => {
    try {
      const response = await fetch(`/api/documents/${documentId}/content`);
      if (!response.ok) throw new Error('Failed to fetch document data');

      const data = await response.json();
      console.log('Received CV data:', data);

      if (!data.metadata?.extractedData) {
        throw new Error('No CV data extracted');
      }

      const extractedData = data.metadata.extractedData;
      setCVData(extractedData);

      // Update identification info if available
      if (extractedData.identification) {
        const {
          firstName,
          lastName,
          address1,
          city,
          state,
          zipCode
        } = extractedData.identification;

        setPersonalInfo({
          firstName,
          lastName,
          address1,
          city,
          state,
          zipCode
        });
      }

      const pngResponse = await fetch('/api/pdf/first-page');
      const pngData = await pngResponse.json();
      if (pngData.urls && pngData.urls[0]) {
        setPngUrl(pngData.urls[0]);
      }
    } catch (error) {
      console.error('Error fetching CV data:', error);
      setCVData(null);
      setPngUrl(null);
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
                      <Label htmlFor="lastName" className="text-xs">Last Name</Label>
                      <Input
                        id="lastName"
                        value={personalInfo.lastName}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, lastName: e.target.value }))}
                        className="rounded-none h-8"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <Label htmlFor="address1" className="text-xs">Address</Label>
                      <Input
                        id="address1"
                        value={personalInfo.address1}
                        onChange={(e) => setPersonalInfo(prev => ({ ...prev, address1: e.target.value }))}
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
                  </div>
                </div>
              </div>
            ) : category.name === 'Professional Experience' ? (
              <div className="space-y-6">
                {cvData?.workExperience && cvData.workExperience.length > 0 ? (
                  <div className="grid gap-4">
                    {cvData.workExperience.map((exp, index) => (
                      <Card key={index} className="p-4">
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <h4 className="font-medium">{exp.title}</h4>
                            <span className="text-sm text-muted-foreground">{exp.duration}</span>
                          </div>
                          <p className="text-sm font-medium">{exp.organization}</p>
                          <p className="text-sm text-muted-foreground">{exp.location}</p>
                          <p className="text-sm">{exp.department}</p>
                          <div className="space-y-2">
                            <h5 className="text-sm font-medium">Responsibilities:</h5>
                            <ul className="list-disc list-inside text-sm space-y-1">
                              {exp.responsibilities.map((resp, i) => (
                                <li key={i}>{resp}</li>
                              ))}
                            </ul>
                          </div>
                          {exp.achievements && exp.achievements.length > 0 && (
                            <div className="space-y-2">
                              <h5 className="text-sm font-medium">Achievements:</h5>
                              <ul className="list-disc list-inside text-sm space-y-1">
                                {exp.achievements.map((achievement, i) => (
                                  <li key={i}>{achievement}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    No professional experience data available. Upload your CV to populate this section.
                  </div>
                )}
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
                      onChange={handleFileSelect}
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

                {cvData?.education && cvData.education.length > 0 ? (
                  <div className="grid gap-4">
                    {cvData.education.map((edu, index) => (
                      <Card key={index} className="p-4">
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <h4 className="font-medium">{edu.degree}</h4>
                            <span className="text-sm text-muted-foreground">{edu.year}</span>
                          </div>
                          <p className="text-sm">{edu.institution}</p>
                          <p className="text-sm text-muted-foreground">{edu.location}</p>
                          {edu.specialization && (
                            <p className="text-sm">Specialization: {edu.specialization}</p>
                          )}
                          <p className="text-sm text-muted-foreground">{edu.type}</p>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    No education history available. Upload your CV to populate this section.
                  </div>
                )}
              </div>
            ) : category.name === 'Certifications' ? (
              <div className="space-y-6">
                {cvData?.certifications && cvData.certifications.length > 0 ? (
                  <div className="grid gap-4">
                    {cvData.certifications.map((cert, index) => (
                      <Card key={index} className="p-4">
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <h4 className="font-medium">{cert.name}</h4>
                            <span className={`text-sm ${
                              cert.status === 'Active' ? 'text-green-600' : 'text-red-600'
                            }`}>
                              {cert.status}
                            </span>
                          </div>
                          <p className="text-sm">{cert.issuingBody}</p>
                          <p className="text-sm">
                            {cert.type === 'license' ? 'License' : 'Certificate'} #{cert.number}
                          </p>
                          <div className="text-sm text-muted-foreground">
                            <p>Issued: {new Date(cert.issuedDate).toLocaleDateString()}</p>
                            <p>Expires: {new Date(cert.expiryDate).toLocaleDateString()}</p>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    No certifications available. Upload your CV to populate this section.
                  </div>
                )}
              </div>
            ) : category.name === 'Immigration' ? (
              <div className="space-y-6">
                <div className="mt-6">
                  <Label className="text-sm mb-2 block">Parsed CV Data</Label>
                  <pre className="whitespace-pre-wrap break-words text-sm font-mono bg-muted/50 p-4 rounded-md overflow-auto max-h-[600px]">
                    {JSON.stringify(cvData, null, 2)}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-8">
                Upload your CV to populate this section with relevant information.
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;