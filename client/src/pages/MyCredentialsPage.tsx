import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

export const MyCredentialsPage: FC = () => {
  // Query CV data directly - no complex form state needed
  const { data: cvData } = useQuery({
    queryKey: ['/api/documents/latest-cv']
  });

  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const sortedCategories = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);

  // Extract CV data directly from the API response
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
                  {extractedData.workExperience?.map((exp, index) => (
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
                  {extractedData.education?.map((edu, index) => (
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
                    {extractedData.skills?.map((skill, index) => (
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
                    {extractedData.certifications?.map((cert, index) => (
                      <li key={index}>{cert}</li>
                    ))}
                  </ul>
                </div>

                {/* Research Experience Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Research Experience</h3>
                  {extractedData.researchExperience?.map((research, index) => (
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
                    {extractedData.publications?.map((pub, index) => (
                      <li key={index}>{pub}</li>
                    ))}
                  </ul>
                </div>

                {/* Presentations Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Presentations</h3>
                  <ul className="list-disc list-inside space-y-2">
                    {extractedData.presentations?.map((pres, index) => (
                      <li key={index}>{pres}</li>
                    ))}
                  </ul>
                </div>

                {/* Honors and Distinctions Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Honors and Distinctions</h3>
                  {extractedData.honorsAndDistinctions?.map((honor, index) => (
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
                {/* Research Experience Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Research Experience</h3>
                  {extractedData.researchExperience?.map((research, index) => (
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
                    {extractedData.publications?.map((pub, index) => (
                      <li key={index}>{pub}</li>
                    ))}
                  </ul>
                </div>

                {/* Presentations Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Presentations</h3>
                  <ul className="list-disc list-inside space-y-2">
                    {extractedData.presentations?.map((pres, index) => (
                      <li key={index}>{pres}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : category.name === 'Certifications' ? (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Certifications</h3>
                <ul className="list-disc list-inside space-y-2">
                  {extractedData.certifications?.map((cert, index) => (
                    <li key={index}>{cert}</li>
                  ))}
                </ul>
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