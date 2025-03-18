import { FC, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCredentialForm } from '@/hooks/use-credential-form';
import { CVData } from '@/types/cv';
import { Button } from "@/components/ui/button";
import { Edit2, Save, X } from 'lucide-react';

// Editable text component
const EditableField: FC<{ 
  value: string;
  onSave: (value: string) => void;
}> = ({ value, onSave }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);

  const handleSave = () => {
    onSave(editValue);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditValue(value);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-2">
        <Input
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          className="flex-1"
        />
        <Button size="icon" variant="ghost" onClick={handleSave}>
          <Save className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="ghost" onClick={handleCancel}>
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 group">
      <span>{value}</span>
      <Button 
        size="icon" 
        variant="ghost" 
        onClick={() => setIsEditing(true)}
        className="opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <Edit2 className="h-4 w-4" />
      </Button>
    </div>
  );
};

// Component to display arrays of strings with editing
const StringArrayDisplay: FC<{ 
  title: string; 
  items: string[];
  onUpdate?: (items: string[]) => void;
}> = ({ title, items = [], onUpdate }) => (
  <div className="space-y-2">
    <h3 className="font-semibold text-lg">{title}</h3>
    {items && items.length > 0 ? (
      <ul className="list-disc pl-5 space-y-1">
        {items.map((item, index) => (
          <li key={index}>
            <EditableField
              value={item}
              onSave={(newValue) => {
                if (onUpdate) {
                  const newItems = [...items];
                  newItems[index] = newValue;
                  onUpdate(newItems);
                }
              }}
            />
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-muted-foreground">No {title.toLowerCase()} found</p>
    )}
  </div>
);

// Component to display work experience with editing
const WorkExperienceDisplay: FC<{ 
  experiences: CVData['workExperience'];
  onUpdate?: (experiences: CVData['workExperience']) => void;
}> = ({ experiences = [], onUpdate }) => (
  <div className="space-y-4">
    <h3 className="font-semibold text-lg">Work Experience</h3>
    {experiences && experiences.length > 0 ? (
      experiences.map((exp, index) => (
        <div key={index} className="border p-4 space-y-2">
          <EditableField
            value={exp.title}
            onSave={(newValue) => {
              if (onUpdate) {
                const newExperiences = [...experiences];
                newExperiences[index] = { ...exp, title: newValue };
                onUpdate(newExperiences);
              }
            }}
          />
          <div className="text-sm text-muted-foreground">
            <EditableField
              value={`${exp.company} • ${exp.duration}`}
              onSave={(newValue) => {
                if (onUpdate) {
                  const [company, duration] = newValue.split(' • ');
                  const newExperiences = [...experiences];
                  newExperiences[index] = { ...exp, company, duration };
                  onUpdate(newExperiences);
                }
              }}
            />
          </div>
          <ul className="list-disc pl-5 space-y-1">
            {exp.responsibilities.map((resp, idx) => (
              <li key={idx} className="text-sm">
                <EditableField
                  value={resp}
                  onSave={(newValue) => {
                    if (onUpdate) {
                      const newExperiences = [...experiences];
                      newExperiences[index] = {
                        ...exp,
                        responsibilities: exp.responsibilities.map((r, i) => 
                          i === idx ? newValue : r
                        )
                      };
                      onUpdate(newExperiences);
                    }
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      ))
    ) : (
      <p className="text-muted-foreground">No work experience found</p>
    )}
  </div>
);

// Similar pattern for other display components...
const EducationDisplay: FC<{ 
  education: CVData['education'];
  onUpdate?: (education: CVData['education']) => void;
}> = ({ education = [], onUpdate }) => (
  <div className="space-y-4">
    <h3 className="font-semibold text-lg">Education</h3>
    {education && education.length > 0 ? (
      education.map((edu, index) => (
        <div key={index} className="border p-4">
          <EditableField
            value={edu.degree}
            onSave={(newValue) => {
              if (onUpdate) {
                const newEducation = [...education];
                newEducation[index] = { ...edu, degree: newValue };
                onUpdate(newEducation);
              }
            }}
          />
          <div className="text-sm text-muted-foreground">
            <EditableField
              value={`${edu.institution} • ${edu.year}`}
              onSave={(newValue) => {
                if (onUpdate) {
                  const [institution, year] = newValue.split(' • ');
                  const newEducation = [...education];
                  newEducation[index] = { ...edu, institution, year };
                  onUpdate(newEducation);
                }
              }}
            />
          </div>
        </div>
      ))
    ) : (
      <p className="text-muted-foreground">No education records found</p>
    )}
  </div>
);

const ResearchDisplay: FC<{ research: CVData['researchExperience']; onUpdate?: (research: CVData['researchExperience']) => void; }> = ({ research = [], onUpdate }) => (
    <div className="space-y-4">
        <h3 className="font-semibold text-lg">Research Experience</h3>
        {research && research.length > 0 ? (
            research.map((res, index) => (
                <div key={index} className="border p-4 space-y-2">
                    <EditableField
                        value={res.title}
                        onSave={(newValue) => {
                            if (onUpdate) {
                                const newResearch = [...research];
                                newResearch[index] = { ...res, title: newValue };
                                onUpdate(newResearch);
                            }
                        }}
                    />
                    <div className="text-sm text-muted-foreground">
                        <EditableField
                            value={`${res.institution} • ${res.duration}`}
                            onSave={(newValue) => {
                                if (onUpdate) {
                                    const [institution, duration] = newValue.split(' • ');
                                    const newResearch = [...research];
                                    newResearch[index] = { ...res, institution, duration };
                                    onUpdate(newResearch);
                                }
                            }}
                        />
                    </div>
                    <EditableField
                        value={res.supervisor}
                        onSave={(newValue) => {
                            if (onUpdate) {
                                const newResearch = [...research];
                                newResearch[index] = { ...res, supervisor: newValue };
                                onUpdate(newResearch);
                            }
                        }}
                    />
                    <EditableField
                        value={res.description}
                        onSave={(newValue) => {
                            if (onUpdate) {
                                const newResearch = [...research];
                                newResearch[index] = { ...res, description: newValue };
                                onUpdate(newResearch);
                            }
                        }}
                    />
                </div>
            ))
        ) : (
            <p className="text-muted-foreground">No research experience found</p>
        )}
    </div>
);

const HonorsDisplay: FC<{ honors: CVData['honorsAndDistinctions']; onUpdate?: (honors: CVData['honorsAndDistinctions']) => void; }> = ({ honors = [], onUpdate }) => (
    <div className="space-y-4">
        <h3 className="font-semibold text-lg">Honors and Distinctions</h3>
        {honors && honors.length > 0 ? (
            honors.map((honor, index) => (
                <div key={index} className="border p-4">
                    <EditableField
                        value={honor.title}
                        onSave={(newValue) => {
                            if (onUpdate) {
                                const newHonors = [...honors];
                                newHonors[index] = { ...honor, title: newValue };
                                onUpdate(newHonors);
                            }
                        }}
                    />
                    <div className="text-sm text-muted-foreground">
                        <EditableField
                            value={`${honor.organization} • ${honor.year}`}
                            onSave={(newValue) => {
                                if (onUpdate) {
                                    const [organization, year] = newValue.split(' • ');
                                    const newHonors = [...honors];
                                    newHonors[index] = { ...honor, organization, year };
                                    onUpdate(newHonors);
                                }
                            }}
                        />
                    </div>
                </div>
            ))
        ) : (
            <p className="text-muted-foreground">No honors or distinctions found</p>
        )}
    </div>
);


const MyCredentialsPage: FC = () => {
  const { personalInfo, setPersonalInfo } = useCredentialForm();
  const [extractedData, setExtractedData] = useState<CVData>({
    education: [],
    workExperience: [],
    skills: [],
    certifications: [],
    researchExperience: [],
    publications: [],
    presentations: [],
    honorsAndDistinctions: []
  });

  // Query CV data directly and update state when it arrives
  const { data: cvData } = useQuery({
    queryKey: ['/api/documents/cv'],
    onSuccess: (data) => {
      console.log('CV Data received:', data);
      if (data?.metadata?.extractedData) {
        console.log('Setting extracted data:', data.metadata.extractedData);
        setExtractedData(data.metadata.extractedData);
      } else {
        console.log('No extracted data found in:', data);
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
            {category.name === 'Immigration' && (
              <div>
                <h3>Raw CV Data:</h3>
                <pre className="whitespace-pre-wrap bg-muted p-4 rounded">
                  {JSON.stringify(cvData, null, 2)}
                </pre>
              </div>
            )}
            {category.name === 'Education' ? (
              <div className="space-y-8">
                <EducationDisplay 
                  education={extractedData.education} 
                  onUpdate={(newEducation) => {
                    setExtractedData(prev => ({
                      ...prev,
                      education: newEducation
                    }));
                  }}
                />
              </div>
            ) : category.name === 'Professional Experience' ? (
              <div className="space-y-8">
                <WorkExperienceDisplay 
                  experiences={extractedData.workExperience}
                  onUpdate={(newExperiences) => {
                    setExtractedData(prev => ({
                      ...prev,
                      workExperience: newExperiences
                    }));
                  }}
                />
                <ResearchDisplay 
                  research={extractedData.researchExperience}
                  onUpdate={(newResearch) => {
                    setExtractedData(prev => ({ 
                      ...prev, 
                      researchExperience: newResearch 
                    }));
                  }}
                />
              </div>
            ) : category.name === 'Certifications' ? (
              <div className="space-y-8">
                <StringArrayDisplay 
                  title="Certifications" 
                  items={extractedData.certifications}
                  onUpdate={(newCertifications) => {
                    setExtractedData(prev => ({
                      ...prev,
                      certifications: newCertifications
                    }));
                  }}
                />
                <StringArrayDisplay 
                  title="Skills" 
                  items={extractedData.skills}
                  onUpdate={(newSkills) => {
                    setExtractedData(prev => ({
                      ...prev,
                      skills: newSkills
                    }));
                  }}
                />
              </div>
            ) : category.name === 'Research' ? (
              <div className="space-y-8">
                <StringArrayDisplay 
                  title="Publications" 
                  items={extractedData.publications}
                  onUpdate={(newPublications) => {
                    setExtractedData(prev => ({
                      ...prev,
                      publications: newPublications
                    }));
                  }}
                />
                <StringArrayDisplay 
                  title="Presentations" 
                  items={extractedData.presentations}
                  onUpdate={(newPresentations) => {
                    setExtractedData(prev => ({
                      ...prev,
                      presentations: newPresentations
                    }));
                  }}
                />
                <HonorsDisplay 
                  honors={extractedData.honorsAndDistinctions}
                  onUpdate={(newHonors) => {
                    setExtractedData(prev => ({ 
                      ...prev, 
                      honorsAndDistinctions: newHonors 
                    }));
                  }}
                />
              </div>
            ) : category.name === 'Identification' ? (
              // Keep existing Identification tab content
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  {/* Personal Information Fields */}
                  <div className="space-y-0.5">
                    <Label htmlFor="firstName" className="text-xs">First Name</Label>
                    <EditableField
                      value={personalInfo.firstName}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, firstName: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="middleName" className="text-xs">Middle Name</Label>
                    <EditableField
                      value={personalInfo.middleName}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, middleName: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="lastName" className="text-xs">Last Name</Label>
                    <EditableField
                      value={personalInfo.lastName}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, lastName: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="dateOfBirth" className="text-xs">Date of Birth</Label>
                    <EditableField
                      value={personalInfo.dateOfBirth}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, dateOfBirth: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="sex" className="text-xs">Sex</Label>
                    <EditableField
                      value={personalInfo.sex}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, sex: newValue }))}
                    />
                  </div>

                  {/* Address Fields */}
                  <div className="space-y-0.5">
                    <Label htmlFor="address1" className="text-xs">Address 1</Label>
                    <EditableField
                      value={personalInfo.address1}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, address1: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="address2" className="text-xs">Address 2</Label>
                    <EditableField
                      value={personalInfo.address2}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, address2: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="city" className="text-xs">City</Label>
                    <EditableField
                      value={personalInfo.city}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, city: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="state" className="text-xs">State</Label>
                    <EditableField
                      value={personalInfo.state}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, state: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="zipCode" className="text-xs">Zip Code</Label>
                    <EditableField
                      value={personalInfo.zipCode}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, zipCode: newValue }))}
                    />
                  </div>

                  {/* ID Fields */}
                  <div className="space-y-0.5">
                    <Label htmlFor="licenseNumber" className="text-xs">License Number</Label>
                    <EditableField
                      value={personalInfo.licenseNumber}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, licenseNumber: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="passportNumber" className="text-xs">Passport Number</Label>
                    <EditableField
                      value={personalInfo.passportNumber}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, passportNumber: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="nationality" className="text-xs">Nationality</Label>
                    <EditableField
                      value={personalInfo.nationality}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, nationality: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="issuingCountry" className="text-xs">Issuing Country</Label>
                    <EditableField
                      value={personalInfo.issuingCountry}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, issuingCountry: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="militaryIdNumber" className="text-xs">Military ID Number</Label>
                    <EditableField
                      value={personalInfo.militaryIdNumber}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, militaryIdNumber: newValue }))}
                    />
                  </div>

                  {/* Military Fields */}
                  <div className="space-y-0.5">
                    <Label htmlFor="rank" className="text-xs">Rank</Label>
                    <EditableField
                      value={personalInfo.rank}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, rank: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="branch" className="text-xs">Branch</Label>
                    <EditableField
                      value={personalInfo.branch}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, branch: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="bloodType" className="text-xs">Blood Type</Label>
                    <EditableField
                      value={personalInfo.bloodType}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, bloodType: newValue }))}
                    />
                  </div>

                  {/* Physical Characteristics */}
                  <div className="space-y-0.5">
                    <Label htmlFor="stateIdNumber" className="text-xs">State ID Number</Label>
                    <EditableField
                      value={personalInfo.stateIdNumber}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, stateIdNumber: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="height" className="text-xs">Height</Label>
                    <EditableField
                      value={personalInfo.height}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, height: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="weight" className="text-xs">Weight</Label>
                    <EditableField
                      value={personalInfo.weight}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, weight: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="eyeColor" className="text-xs">Eye Color</Label>
                    <EditableField
                      value={personalInfo.eyeColor}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, eyeColor: newValue }))}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <Label htmlFor="hairColor" className="text-xs">Hair Color</Label>
                    <EditableField
                      value={personalInfo.hairColor}
                      onSave={(newValue) => setPersonalInfo(prev => ({ ...prev, hairColor: newValue }))}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">No data available for this category.</p>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;

type CredentialCategory = {
    id: number;
    name: string;
    displayOrder: number;
};