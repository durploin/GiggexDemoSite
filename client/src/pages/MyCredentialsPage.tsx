import { FC, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCredentialForm } from '@/hooks/use-credential-form';
import { CVData } from '@/types/cv';
import { Button } from "@/components/ui/button";
import { mapCVtoCredentials } from '@/lib/mapCVData';

// Component to display arrays of strings with edit functionality
const StringArrayDisplay: FC<{ title: string; items: string[] }> = ({ title, items = [] }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedItems, setEditedItems] = useState(items);

  if (isEditing) {
    return (
      <div className="space-y-4 p-4 border rounded-md">
        <div className="flex justify-between items-center">
          <h3 className="font-semibold text-lg">{title}</h3>
          <div className="space-x-2">
            <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>Cancel</Button>
            <Button size="sm" onClick={() => {
              items = editedItems;
              setIsEditing(false);
            }}>Save</Button>
          </div>
        </div>
        {editedItems.map((item, index) => (
          <Input
            key={index}
            value={item}
            onChange={(e) => {
              const newItems = [...editedItems];
              newItems[index] = e.target.value;
              setEditedItems(newItems);
            }}
            className="mb-2"
          />
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setEditedItems([...editedItems, ''])}
        >
          Add Item
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 border rounded-md">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-lg">{title}</h3>
        <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>Edit</Button>
      </div>
      {items && items.length > 0 ? (
        <ul className="list-disc pl-5 space-y-2">
          {items.map((item, index) => (
            <li key={index} className="text-sm">{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">No {title.toLowerCase()} found</p>
      )}
    </div>
  );
};

const CertificationDisplay: FC<{ title: string; certifications: CVData['certifications'] }> = ({ title, certifications = [] }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedCertifications, setEditedCertifications] = useState(certifications);

  if (isEditing) {
    return (
      <div className="space-y-4 p-4 border rounded-md">
        <div className="flex justify-between items-center">
          <h3 className="font-semibold text-lg">{title}</h3>
          <div className="space-x-2">
            <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>Cancel</Button>
            <Button size="sm" onClick={() => {
              certifications = editedCertifications;
              setIsEditing(false);
            }}>Save</Button>
          </div>
        </div>
        {editedCertifications.map((cert, index) => (
          <div key={index} className="space-y-2">
            <Input
              value={cert.name}
              onChange={(e) => {
                const newCerts = [...editedCertifications];
                newCerts[index] = { ...newCerts[index], name: e.target.value };
                setEditedCertifications(newCerts);
              }}
              placeholder="Certification Name"
              className="mb-2"
            />
            <Input
              value={cert.issuingOrganization}
              onChange={(e) => {
                const newCerts = [...editedCertifications];
                newCerts[index] = { ...newCerts[index], issuingOrganization: e.target.value };
                setEditedCertifications(newCerts);
              }}
              placeholder="Issuing Organization"
              className="mb-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                value={cert.issueDate}
                onChange={(e) => {
                  const newCerts = [...editedCertifications];
                  newCerts[index] = { ...newCerts[index], issueDate: e.target.value };
                  setEditedCertifications(newCerts);
                }}
                placeholder="Issue Date"
              />
              <Input
                value={cert.expirationDate || ''}
                onChange={(e) => {
                  const newCerts = [...editedCertifications];
                  newCerts[index] = { ...newCerts[index], expirationDate: e.target.value };
                  setEditedCertifications(newCerts);
                }}
                placeholder="Expiration Date (Optional)"
              />
            </div>
          </div>
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setEditedCertifications([...editedCertifications, {
            name: '',
            issuingOrganization: '',
            issueDate: '',
            expirationDate: '',
            certificationNumber: ''
          }])}
        >
          Add Certification
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 border rounded-md">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-lg">{title}</h3>
        <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>Edit</Button>
      </div>
      {certifications && certifications.length > 0 ? (
        <div className="space-y-4">
          {certifications.map((cert, index) => (
            <div key={index} className="p-3 bg-muted rounded-md">
              <h4 className="font-medium">{cert.name}</h4>
              <p className="text-sm text-muted-foreground">
                {cert.issuingOrganization}
                {cert.issueDate && ` • Issued: ${cert.issueDate}`}
                {cert.expirationDate && ` • Expires: ${cert.expirationDate}`}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">No certifications found</p>
      )}
    </div>
  );
};

const WorkExperienceDisplay: FC<{ title?: string; experiences: CVData['workExperience'] }> = ({ title = "Work Experience", experiences = [] }) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editedExperience, setEditedExperience] = useState<any>(null);

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-xl mb-4">{title}</h3>
      {experiences && experiences.length > 0 ? (
        experiences.map((exp, index) => (
          <div key={index} className="border rounded-md p-4 space-y-3">
            {editingIndex === index ? (
              <>
                <Input
                  value={editedExperience.title}
                  onChange={(e) => setEditedExperience({...editedExperience, title: e.target.value})}
                  className="mb-2"
                  placeholder="Job Title"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={editedExperience.company}
                    onChange={(e) => setEditedExperience({...editedExperience, company: e.target.value})}
                    placeholder="Company"
                  />
                  <Input
                    value={editedExperience.duration}
                    onChange={(e) => setEditedExperience({...editedExperience, duration: e.target.value})}
                    placeholder="Duration"
                  />
                </div>
                <div className="space-y-2">
                  {editedExperience.responsibilities.map((resp: string, idx: number) => (
                    <Input
                      key={idx}
                      value={resp}
                      onChange={(e) => {
                        const newResp = [...editedExperience.responsibilities];
                        newResp[idx] = e.target.value;
                        setEditedExperience({...editedExperience, responsibilities: newResp});
                      }}
                      placeholder={`Responsibility ${idx + 1}`}
                    />
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const newResp = [...editedExperience.responsibilities, ''];
                      setEditedExperience({...editedExperience, responsibilities: newResp});
                    }}
                  >
                    Add Responsibility
                  </Button>
                </div>
                <div className="flex justify-end space-x-2 mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingIndex(null);
                      setEditedExperience(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      experiences[index] = editedExperience;
                      setEditingIndex(null);
                      setEditedExperience(null);
                    }}
                  >
                    Save
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between items-start">
                  <h4 className="font-medium text-lg">{exp.title}</h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingIndex(index);
                      setEditedExperience({...exp});
                    }}
                  >
                    Edit
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">{exp.company} • {exp.duration}</p>
                {exp.responsibilities && exp.responsibilities.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1">
                    {exp.responsibilities.map((resp, idx) => (
                      <li key={idx} className="text-sm">{resp}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        ))
      ) : (
        <p className="text-muted-foreground">No {title.toLowerCase()} found</p>
      )}
    </div>
  );
};

const EducationDisplay: FC<{ education: CVData['education'] }> = ({ education = [] }) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editedEducation, setEditedEducation] = useState<any>(null);

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-xl mb-4">Education</h3>
      {education && education.length > 0 ? (
        education.map((edu, index) => (
          <div key={index} className="border rounded-md p-4">
            {editingIndex === index ? (
              <>
                <Input
                  value={editedEducation.degree}
                  onChange={(e) => setEditedEducation({...editedEducation, degree: e.target.value})}
                  className="mb-2"
                  placeholder="Degree"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={editedEducation.institution}
                    onChange={(e) => setEditedEducation({...editedEducation, institution: e.target.value})}
                    placeholder="Institution"
                  />
                  <Input
                    value={editedEducation.year}
                    onChange={(e) => setEditedEducation({...editedEducation, year: e.target.value})}
                    placeholder="Year"
                  />
                </div>
                <div className="flex justify-end space-x-2 mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingIndex(null);
                      setEditedEducation(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      education[index] = editedEducation;
                      setEditingIndex(null);
                      setEditedEducation(null);
                    }}
                  >
                    Save
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between items-start">
                  <h4 className="font-medium text-lg">{edu.degree}</h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingIndex(index);
                      setEditedEducation({...edu});
                    }}
                  >
                    Edit
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">{edu.institution} • {edu.year}</p>
              </>
            )}
          </div>
        ))
      ) : (
        <p className="text-muted-foreground">No education records found</p>
      )}
    </div>
  );
};

const ResearchDisplay: FC<{ research: CVData['researchExperience'] }> = ({ research = [] }) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editedResearch, setEditedResearch] = useState<any>(null);

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-xl mb-4">Research Experience</h3>
      {research && research.length > 0 ? (
        research.map((res, index) => (
          <div key={index} className="border rounded-md p-4 space-y-3">
            {editingIndex === index ? (
              <>
                <Input
                  value={editedResearch.title}
                  onChange={(e) => setEditedResearch({...editedResearch, title: e.target.value})}
                  className="mb-2"
                  placeholder="Research Title"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={editedResearch.institution}
                    onChange={(e) => setEditedResearch({...editedResearch, institution: e.target.value})}
                    placeholder="Institution"
                  />
                  <Input
                    value={editedResearch.duration}
                    onChange={(e) => setEditedResearch({...editedResearch, duration: e.target.value})}
                    placeholder="Duration"
                  />
                </div>
                <Input
                  value={editedResearch.supervisor}
                  onChange={(e) => setEditedResearch({...editedResearch, supervisor: e.target.value})}
                  placeholder="Supervisor"
                />
                <Input
                  value={editedResearch.description}
                  onChange={(e) => setEditedResearch({...editedResearch, description: e.target.value})}
                  placeholder="Description"
                />
                <div className="flex justify-end space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingIndex(null);
                      setEditedResearch(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      research[index] = editedResearch;
                      setEditingIndex(null);
                      setEditedResearch(null);
                    }}
                  >
                    Save
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between items-start">
                  <h4 className="font-medium text-lg">{res.title}</h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingIndex(index);
                      setEditedResearch({...res});
                    }}
                  >
                    Edit
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  {res.institution} • {res.duration}
                </p>
                <p className="text-sm">Supervisor: {res.supervisor}</p>
                <p className="text-sm">{res.description}</p>
              </>
            )}
          </div>
        ))
      ) : (
        <p className="text-muted-foreground">No research experience found</p>
      )}
    </div>
  );
};

const HonorsDisplay: FC<{ honors: CVData['honorsAndDistinctions'] }> = ({ honors = [] }) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editedHonor, setEditedHonor] = useState<any>(null);

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-xl mb-4">Honors and Distinctions</h3>
      {honors && honors.length > 0 ? (
        honors.map((honor, index) => (
          <div key={index} className="border rounded-md p-4">
            {editingIndex === index ? (
              <>
                <Input
                  value={editedHonor.title}
                  onChange={(e) => setEditedHonor({...editedHonor, title: e.target.value})}
                  className="mb-2"
                  placeholder="Honor Title"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={editedHonor.organization}
                    onChange={(e) => setEditedHonor({...editedHonor, organization: e.target.value})}
                    placeholder="Organization"
                  />
                  <Input
                    value={editedHonor.year}
                    onChange={(e) => setEditedHonor({...editedHonor, year: e.target.value})}
                    placeholder="Year"
                  />
                </div>
                <div className="flex justify-end space-x-2 mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingIndex(null);
                      setEditedHonor(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      honors[index] = editedHonor;
                      setEditingIndex(null);
                      setEditedHonor(null);
                    }}
                  >
                    Save
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between items-start">
                  <h4 className="font-medium text-lg">{honor.title}</h4>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingIndex(index);
                      setEditedHonor({...honor});
                    }}
                  >
                    Edit
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">{honor.organization} • {honor.year}</p>
              </>
            )}
          </div>
        ))
      ) : (
        <p className="text-muted-foreground">No honors or distinctions found</p>
      )}
    </div>
  );
};

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

export const MyCredentialsPage: FC = () => {
  const { personalInfo, setPersonalInfo } = useCredentialForm();

  const { data: documents = [] } = useQuery({
    queryKey: ['/api/documents'],
  });

  const latestCV = documents
    .filter(doc => doc.document_type === 'cv')
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];

  const extractedData = latestCV?.metadata?.extractedData || {};
  const mappedData = mapCVtoCredentials(extractedData);

  console.log('Raw CV Document:', latestCV);
  console.log('Extracted data structure:', extractedData);
  console.log('Mapped credential data:', mappedData);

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
            {category.name === 'Immigration' ? (
              <div>
                <h3 className="font-semibold text-xl mb-4">Immigration Status</h3>
                {mappedData.immigrationStatus ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Visa Type</Label>
                        <p className="text-sm">{mappedData.immigrationStatus.visaType || 'Not specified'}</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Visa Expiry</Label>
                        <p className="text-sm">{mappedData.immigrationStatus.visaExpiry || 'Not specified'}</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Work Authorization</Label>
                        <p className="text-sm">{mappedData.immigrationStatus.workAuthorization || 'Not specified'}</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Country of Origin</Label>
                        <p className="text-sm">{mappedData.immigrationStatus.countryOfOrigin || 'Not specified'}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">No immigration status information available.</p>
                )}
              </div>

            ) : category.name === 'Identification' ? (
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
                    <Label htmlFor="sex" className="text-xs">Sex</Label>
                    <Input
                      id="sex"
                      value={personalInfo.sex}
                      onChange={(e) => setPersonalInfo(prev => ({ ...prev, sex: e.target.value }))}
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
            ) : category.name === 'Education' ? (
              <div className="space-y-8">
                <EducationDisplay education={mappedData.education} />
              </div>
            ) : category.name === 'Professional Experience' ? (
              <div className="space-y-8">
                <WorkExperienceDisplay title="General Work Experience" experiences={mappedData.workExperience} />
                <WorkExperienceDisplay title="Medical Employment" experiences={mappedData.medicalEmployment} />
                <WorkExperienceDisplay title="Teaching Experience" experiences={mappedData.teachingExperience} />
              </div>
            ) : category.name === 'Certifications' ? (
              <div className="space-y-8">
                <CertificationDisplay title="Certifications" certifications={mappedData.certifications} />
                <StringArrayDisplay title="Skills" items={mappedData.skills} />
<StringArrayDisplay title="Professional Activities" items={mappedData.professionalActivities} />
                    <StringArrayDisplay title="Additional Qualifications" items={mappedData.additionalQualifications} />
                    <StringArrayDisplay title="Interests" items={mappedData.interests} />
                  </div>
                ) : category.name === 'Research' ? (
                  <div className="space-y-8">
                    <ResearchDisplay research={mappedData.researchExperience} />
                    <StringArrayDisplay title="Publications" items={mappedData.publications} />
                    <StringArrayDisplay title="Presentations" items={mappedData.presentations} />
                    <HonorsDisplay honors={mappedData.honorsAndDistinctions} />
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