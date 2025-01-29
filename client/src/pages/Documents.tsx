import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Upload, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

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

      const data = await response.json();
      if (data.documentId) {
        await handleUploadSuccess(data.documentId);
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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    } else {
      setSelectedFile(null);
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
                    <div className="space-y-6">
                      <Step 
                        title="Driver's License"
                        isActive={true}
                      >
                        <div className="mt-2 space-y-6">
                          <div className="flex items-center gap-4">
                            <div className="w-64">
                              <Label htmlFor="license-file" className="text-sm mb-2 block">
                                Select your Driver License file
                              </Label>
                              <Input
                                id="license-file"
                                type="file"
                                accept=".pdf,.docx"
                                onChange={handleFileSelect}
                                disabled={uploadMutation.isPending}
                              />
                            </div>
                            <Button
                              variant="outline"
                              onClick={handleUpload}
                              disabled={!selectedFile || uploadMutation.isPending}
                            >
                              {uploadMutation.isPending ? (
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