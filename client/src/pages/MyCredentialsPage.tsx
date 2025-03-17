import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCredentialForm } from '@/hooks/use-credential-form';

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

export const MyCredentialsPage: FC = () => {
  const { personalInfo, setPersonalInfo } = useCredentialForm();

  // Query driver's license data
  useQuery({
    queryKey: ['/api/documents/latest-license'],
    onSuccess: (data) => {
      console.log('License data received:', data);
      const extractedData = data?.metadata?.extractedData;
      if (extractedData) {
        setPersonalInfo(prev => ({
          ...prev,
          licenseNumber: extractedData.documentNumber || '',
          firstName: extractedData.firstName || '',
          lastName: extractedData.lastName || '',
          middleName: extractedData.middleName || '',
          dateOfBirth: extractedData.dateOfBirth || '',
          address1: extractedData.address1 || '',
          address2: extractedData.address2 || '',
          city: extractedData.city || '',
          state: extractedData.state || '',
          zipCode: extractedData.zipCode || '',
          sex: extractedData.sex || ''
        }));
      }
    }
  });

  // Query passport data
  useQuery({
    queryKey: ['/api/documents/latest-passport'],
    onSuccess: (data) => {
      console.log('Passport data received:', data);
      const extractedData = data?.metadata?.extractedData;
      if (extractedData) {
        setPersonalInfo(prev => ({
          ...prev,
          passportNumber: extractedData.passportNumber || '',
          nationality: extractedData.nationality || '',
          issuingCountry: extractedData.issuingCountry || '',
          // Only update these if not already set by driver's license
          firstName: prev.firstName || extractedData.firstName || '',
          lastName: prev.lastName || extractedData.lastName || '',
          middleName: prev.middleName || extractedData.middleName || '',
          dateOfBirth: prev.dateOfBirth || extractedData.dateOfBirth || '',
          sex: prev.sex || extractedData.sex || ''
        }));
      }
    }
  });

  // Query state ID data
  useQuery({
    queryKey: ['/api/documents/latest-state-id'],
    onSuccess: (data) => {
      console.log('State ID data received:', data);
      const extractedData = data?.metadata?.extractedData;
      if (extractedData) {
        setPersonalInfo(prev => ({
          ...prev,
          stateIdNumber: extractedData.idNumber || extractedData.documentNumber || '',
          height: extractedData.height || '',
          weight: extractedData.weight || '',
          eyeColor: extractedData.eyeColor || '',
          hairColor: extractedData.hairColor || '',
          // Only update these if not already set by driver's license or passport
          firstName: prev.firstName || extractedData.firstName || '',
          lastName: prev.lastName || extractedData.lastName || '',
          middleName: prev.middleName || extractedData.middleName || '',
          dateOfBirth: prev.dateOfBirth || extractedData.dateOfBirth || '',
          address1: prev.address1 || extractedData.address1 || '',
          address2: prev.address2 || extractedData.address2 || '',
          city: prev.city || extractedData.city || '',
          state: prev.state || extractedData.state || '',
          zipCode: prev.zipCode || extractedData.zipCode || '',
          sex: prev.sex || extractedData.sex || ''
        }));
      }
    }
  });

  // Query military ID data
  useQuery({
    queryKey: ['/api/documents/latest-military-id'],
    onSuccess: (data) => {
      console.log('Military ID data received:', data);
      const extractedData = data?.metadata?.extractedData;
      if (extractedData) {
        setPersonalInfo(prev => ({
          ...prev,
          militaryIdNumber: extractedData.militaryIdNumber || extractedData.documentNumber || '',
          rank: extractedData.rank || '',
          branch: extractedData.branch || '',
          bloodType: extractedData.bloodType || '',
          // Only update these if not already set by other IDs
          firstName: prev.firstName || extractedData.firstName || '',
          lastName: prev.lastName || extractedData.lastName || '',
          middleName: prev.middleName || extractedData.middleName || '',
          dateOfBirth: prev.dateOfBirth || extractedData.dateOfBirth || '',
          sex: prev.sex || extractedData.sex || ''
        }));
      }
    }
  });

  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const sortedCategories = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="container mx-auto px-4 py-6">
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
                    <Label htmlFor="sex" className="text-xs">Sex</Label>
                    <Input
                      id="sex"
                      value={personalInfo.sex}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, sex: e.target.value }))}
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
                  <div className="space-y-0.5">
                    <Label htmlFor="passportNumber" className="text-xs">Passport Number</Label>
                    <Input
                      id="passportNumber"
                      value={personalInfo.passportNumber}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, passportNumber: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="nationality" className="text-xs">Nationality</Label>
                    <Input
                      id="nationality"
                      value={personalInfo.nationality}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, nationality: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="issuingCountry" className="text-xs">Issuing Country</Label>
                    <Input
                      id="issuingCountry"
                      value={personalInfo.issuingCountry}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, issuingCountry: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="militaryIdNumber" className="text-xs">Military ID Number</Label>
                    <Input
                      id="militaryIdNumber"
                      value={personalInfo.militaryIdNumber}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, militaryIdNumber: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="rank" className="text-xs">Rank</Label>
                    <Input
                      id="rank"
                      value={personalInfo.rank}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, rank: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="branch" className="text-xs">Branch</Label>
                    <Input
                      id="branch"
                      value={personalInfo.branch}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, branch: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="bloodType" className="text-xs">Blood Type</Label>
                    <Input
                      id="bloodType"
                      value={personalInfo.bloodType}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, bloodType: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="stateIdNumber" className="text-xs">State ID Number</Label>
                    <Input
                      id="stateIdNumber"
                      value={personalInfo.stateIdNumber}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, stateIdNumber: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="height" className="text-xs">Height</Label>
                    <Input
                      id="height"
                      value={personalInfo.height}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, height: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="weight" className="text-xs">Weight</Label>
                    <Input
                      id="weight"
                      value={personalInfo.weight}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, weight: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="eyeColor" className="text-xs">Eye Color</Label>
                    <Input
                      id="eyeColor"
                      value={personalInfo.eyeColor}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, eyeColor: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="hairColor" className="text-xs">Hair Color</Label>
                    <Input
                      id="hairColor"
                      value={personalInfo.hairColor}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, hairColor: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p>No data available for this category.</p>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;