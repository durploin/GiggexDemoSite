import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCredentialForm } from '@/hooks/use-credential-form';
import { CVData } from '@/types/cv';

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

// Component to display arrays of strings
const StringArrayDisplay: FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <div className="space-y-2">
    <h3 className="font-semibold text-lg">{title}</h3>
    {items.length > 0 ? (
      <ul className="list-disc pl-5 space-y-1">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    ) : (
      <p className="text-muted-foreground">No {title.toLowerCase()} found</p>
    )}
  </div>
);

// Component to display work experience
const WorkExperienceDisplay: FC<{ experiences: CVData['workExperience'] }> = ({ experiences }) => (
  <div className="space-y-4">
    <h3 className="font-semibold text-lg">Work Experience</h3>
    {experiences.length > 0 ? (
      experiences.map((exp, index) => (
        <div key={index} className="border p-4 space-y-2">
          <h4 className="font-medium">{exp.title}</h4>
          <p className="text-sm text-muted-foreground">{exp.company} • {exp.duration}</p>
          <ul className="list-disc pl-5 space-y-1">
            {exp.responsibilities.map((resp, idx) => (
              <li key={idx} className="text-sm">{resp}</li>
            ))}
          </ul>
        </div>
      ))
    ) : (
      <p className="text-muted-foreground">No work experience found</p>
    )}
  </div>
);

// Component to display education
const EducationDisplay: FC<{ education: CVData['education'] }> = ({ education }) => (
  <div className="space-y-4">
    <h3 className="font-semibold text-lg">Education</h3>
    {education.length > 0 ? (
      education.map((edu, index) => (
        <div key={index} className="border p-4">
          <h4 className="font-medium">{edu.degree}</h4>
          <p className="text-sm text-muted-foreground">{edu.institution} • {edu.year}</p>
        </div>
      ))
    ) : (
      <p className="text-muted-foreground">No education records found</p>
    )}
  </div>
);

// Component to display research experience
const ResearchDisplay: FC<{ research: CVData['researchExperience'] }> = ({ research }) => (
  <div className="space-y-4">
    <h3 className="font-semibold text-lg">Research Experience</h3>
    {research.length > 0 ? (
      research.map((res, index) => (
        <div key={index} className="border p-4 space-y-2">
          <h4 className="font-medium">{res.title}</h4>
          <p className="text-sm text-muted-foreground">
            {res.institution} • {res.duration}
          </p>
          <p className="text-sm">Supervisor: {res.supervisor}</p>
          <p className="text-sm">{res.description}</p>
        </div>
      ))
    ) : (
      <p className="text-muted-foreground">No research experience found</p>
    )}
  </div>
);

// Component to display honors and distinctions
const HonorsDisplay: FC<{ honors: CVData['honorsAndDistinctions'] }> = ({ honors }) => (
  <div className="space-y-4">
    <h3 className="font-semibold text-lg">Honors and Distinctions</h3>
    {honors.length > 0 ? (
      honors.map((honor, index) => (
        <div key={index} className="border p-4">
          <h4 className="font-medium">{honor.title}</h4>
          <p className="text-sm text-muted-foreground">{honor.organization} • {honor.year}</p>
        </div>
      ))
    ) : (
      <p className="text-muted-foreground">No honors or distinctions found</p>
    )}
  </div>
);

export const MyCredentialsPage: FC = () => {
  const { personalInfo, setPersonalInfo } = useCredentialForm();

  // Query CV data directly - no complex form state needed
  const { data: cvData } = useQuery({
    queryKey: ['/api/documents/cv'], // Fix the endpoint URL
    onSuccess: (data) => {
      console.log('CV Data received:', data);
    }
  });

  console.log('Raw CV Data received:', cvData);

  // Keep existing queries
  const { data: licenseData } = useQuery({
    queryKey: ['/api/documents/latest-license'],
    onSuccess: (data) => {
      if (data?.metadata) {
        const newState = {
          ...personalInfo,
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
        };
        setPersonalInfo(newState);
      }
    }
  });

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

  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  console.log('Categories received:', categories);

  const sortedCategories = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);

  // Extract CV data from the metadata if available
  const extractedData = cvData?.metadata?.extractedData || {
    workExperience: [],
    education: [],
    skills: [],
    certifications: [],
    researchExperience: [],
    publications: [],
    presentations: [],
    honorsAndDistinctions: []
  };

  console.log('Extracted CV data:', extractedData);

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

        {sortedCategories.map((category) => {
          console.log('Rendering category:', category.name);
          return (
            <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
              <div className="mb-4">Current tab: {category.name}</div>
              {category.name === 'Immigration' && (
                <div>
                  <h3>Immigration Data Debug:</h3>
                  <pre className="whitespace-pre-wrap bg-muted p-4 rounded">
                    {JSON.stringify(cvData, null, 2)}
                  </pre>
                </div>
              )}
              {category.name === 'Identification' ? (
                // Keep existing Identification tab content unchanged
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
              ) : category.name === 'Work History' ? (
                <div className="space-y-8">
                  <WorkExperienceDisplay experiences={extractedData.workExperience} />
                  <EducationDisplay education={extractedData.education} />
                  <ResearchDisplay research={extractedData.researchExperience} />
                </div>
              ) : category.name === 'Qualifications' ? (
                <div className="space-y-8">
                  <StringArrayDisplay title="Skills" items={extractedData.skills} />
                  <StringArrayDisplay title="Certifications" items={extractedData.certifications} />
                </div>
              ) : category.name === 'Publications & Presentations' ? (
                <div className="space-y-8">
                  <StringArrayDisplay title="Publications" items={extractedData.publications} />
                  <StringArrayDisplay title="Presentations" items={extractedData.presentations} />
                  <HonorsDisplay honors={extractedData.honorsAndDistinctions} />
                </div>
              ) : (
                <p className="text-muted-foreground">No data available for this category.</p>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;