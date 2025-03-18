import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCredentialForm } from '@/hooks/use-credential-form';
import { mapCVtoCredentials } from '@/lib/mapCVData';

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
  const { data: licenseData } = useQuery({
    queryKey: ['/api/documents/latest-license'],
    onSuccess: (data) => {
      if (data?.metadata) {
        setPersonalInfo(prev => ({
          ...prev,
          licenseNumber: data.metadata.documentNumber,
          firstName: data.metadata.firstName,
          lastName: data.metadata.lastName,
          middleName: data.metadata.middleName,
          dateOfBirth: data.metadata.dateOfBirth,
          address1: data.metadata.address1,
          address2: data.metadata.address2,
          city: data.metadata.city,
          state: data.metadata.state,
          zipCode: data.metadata.zipCode,
          sex: data.metadata.sex
        }));
      }
    }
  });

  // Query passport data
  const { data: passportData } = useQuery({
    queryKey: ['/api/documents/latest-passport'],
    onSuccess: (data) => {
      if (data?.metadata) {
        setPersonalInfo(prev => ({
          ...prev,
          passportNumber: data.metadata.passportNumber,
          nationality: data.metadata.nationality,
          issuingCountry: data.metadata.issuingCountry
        }));
      }
    }
  });

  // Query state ID data
  const { data: stateIdData } = useQuery({
    queryKey: ['/api/documents/latest-state-id'],
    onSuccess: (data) => {
      if (data?.metadata) {
        setPersonalInfo(prev => ({
          ...prev,
          stateIdNumber: data.metadata.idNumber || data.metadata.documentNumber,
          height: data.metadata.height,
          weight: data.metadata.weight,
          eyeColor: data.metadata.eyeColor,
          hairColor: data.metadata.hairColor
        }));
      }
    }
  });

  // Query military ID data
  const { data: militaryIdData } = useQuery({
    queryKey: ['/api/documents/latest-military-id'],
    onSuccess: (data) => {
      if (data?.metadata) {
        setPersonalInfo(prev => ({
          ...prev,
          militaryIdNumber: data.metadata.militaryIdNumber || data.metadata.documentNumber,
          rank: data.metadata.rank,
          branch: data.metadata.branch,
          bloodType: data.metadata.bloodType
        }));
      }
    }
  });

  // Query CV data
  const { data: cvData } = useQuery({
    queryKey: ['/api/documents/latest-cv'],
    onSuccess: (data) => {
      console.log('CV Data received:', data);
      if (data?.metadata?.extractedData) {
        console.log('Extracted CV data:', data.metadata.extractedData);
        const mappedData = mapCVtoCredentials(data.metadata.extractedData);
        console.log('Mapped CV data:', mappedData);
        setPersonalInfo(prev => {
          const newState = {
            ...prev,
            workExperience: mappedData.workExperience,
            education: mappedData.education,
            skills: mappedData.skills,
            certifications: mappedData.certifications,
            researchExperience: mappedData.researchExperience,
            publications: mappedData.publications,
            presentations: mappedData.presentations,
            honorsAndDistinctions: mappedData.honorsAndDistinctions
          };
          console.log('New personal info state:', newState);
          return newState;
        });
      } else {
        console.log('No CV data found in response');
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
            {category.name === 'Professional Experience' ? (
              <div className="space-y-8">
                {/* Work Experience Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Work Experience</h3>
                  {personalInfo.workExperience?.map((exp, index) => (
                    <div key={index} className="border p-4 space-y-2">
                      <div className="font-medium">{exp.title}</div>
                      <div>{exp.company}</div>
                      <div className="text-sm text-muted-foreground">{exp.duration}</div>
                      <ul className="list-disc list-inside space-y-1">
                        {exp.responsibilities.map((resp, idx) => (
                          <li key={idx} className="text-sm">{resp}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                {/* Education Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Education</h3>
                  {personalInfo.education?.map((edu, index) => (
                    <div key={index} className="border p-4">
                      <div className="font-medium">{edu.degree}</div>
                      <div>{edu.institution}</div>
                      <div className="text-sm text-muted-foreground">{edu.year}</div>
                    </div>
                  ))}
                </div>

                {/* Skills Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Skills</h3>
                  <div className="flex flex-wrap gap-2">
                    {personalInfo.skills?.map((skill, index) => (
                      <div key={index} className="bg-accent px-3 py-1 rounded-full text-sm">
                        {skill}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Certifications Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Certifications</h3>
                  <ul className="list-disc list-inside space-y-2">
                    {personalInfo.certifications?.map((cert, index) => (
                      <li key={index}>{cert}</li>
                    ))}
                  </ul>
                </div>

                {/* Research Experience Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Research Experience</h3>
                  {personalInfo.researchExperience?.map((research, index) => (
                    <div key={index} className="border p-4 space-y-2">
                      <div className="font-medium">{research.title}</div>
                      <div>{research.institution}</div>
                      <div className="text-sm text-muted-foreground">{research.duration}</div>
                      <div>Supervisor: {research.supervisor}</div>
                      <p className="text-sm">{research.description}</p>
                    </div>
                  ))}
                </div>

                {/* Publications Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Publications</h3>
                  <ul className="list-disc list-inside space-y-2">
                    {personalInfo.publications?.map((pub, index) => (
                      <li key={index}>{pub}</li>
                    ))}
                  </ul>
                </div>

                {/* Presentations Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Presentations</h3>
                  <ul className="list-disc list-inside space-y-2">
                    {personalInfo.presentations?.map((pres, index) => (
                      <li key={index}>{pres}</li>
                    ))}
                  </ul>
                </div>

                {/* Honors and Distinctions Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Honors and Distinctions</h3>
                  {personalInfo.honorsAndDistinctions?.map((honor, index) => (
                    <div key={index} className="border p-4">
                      <div className="font-medium">{honor.title}</div>
                      <div>{honor.organization}</div>
                      <div className="text-sm text-muted-foreground">{honor.year}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : category.name === 'Research' ? (
              <div className="space-y-8">
                <div>
                  <h3 className="text-lg font-semibold mb-2">Driver's License Data</h3>
                  <pre className="bg-gray-100 p-4 rounded-md overflow-auto">
                    {JSON.stringify(licenseData, null, 2)}
                  </pre>
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">Passport Data</h3>
                  <pre className="bg-gray-100 p-4 rounded-md overflow-auto">
                    {JSON.stringify(passportData, null, 2)}
                  </pre>
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">State ID Data</h3>
                  <pre className="bg-gray-100 p-4 rounded-md overflow-auto">
                    {JSON.stringify(stateIdData, null, 2)}
                  </pre>
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">Military ID Data</h3>
                  <pre className="bg-gray-100 p-4 rounded-md overflow-auto">
                    {JSON.stringify(militaryIdData, null, 2)}
                  </pre>
                </div>
              </div>
            ) : category.name === 'Identification' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  {/* Personal Information Fields */}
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
                    <Label htmlFor="sex" className="text-xs">Sex</Label>
                    <Input
                      id="sex"
                      value={personalInfo.sex}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, sex: e.target.value }))}
                      className="rounded-none h-8"
                    />
                  </div>

                  {/* Address Fields */}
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

                  {/* ID Fields */}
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

                  {/* Military Fields */}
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

                  {/* Physical Characteristics */}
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