import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useCredentialForm } from '@/hooks/use-credential-form';

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

const MyCredentialsPage: FC = () => {
  const { personalInfo } = useCredentialForm();

  const { data: cvData } = useQuery({
    queryKey: ['/api/documents/cv'],
  });

  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const sortedCategories = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);

  // Function to get section content based on category name
  const getSectionContent = (categoryName: string) => {
    if (!cvData?.metadata?.extractedData) return null;

    const sections = cvData.metadata.extractedData.split(/(?=^[A-Z][a-zA-Z\s&]+:)/m);

    // Match the exact section titles from the ChatGPT output
    const matchSection = {
      'Medical Employment': sections.find(section => section.trim().startsWith('Medical Employment:')),
      'Insurance': sections.find(section => section.trim().startsWith('Insurance Endowments:')),
      // add other exact matches if needed
    }[categoryName];

    if (!matchSection) {
      // For other sections, try to match the category name directly
      const defaultMatch = sections.find(section => 
        section.trim().startsWith(`${categoryName}:`)
      );
      return defaultMatch ? defaultMatch.replace(`${categoryName}:`, '').trim() : null;
    }

    // For special sections, return the full content including subsections
    return matchSection.replace(/^[^:]+:/, '').trim();
  };

  // Add AI Extraction as a special category
  const allCategories = [
    ...sortedCategories,
    {
      id: -1,
      name: "AI Extraction",
      description: "Complete AI-extracted CV data",
      required: false,
      displayOrder: 999
    }
  ];

  return (
    <div className="container mx-auto px-4 py-6">
      <Tabs defaultValue={sortedCategories[0]?.id.toString() || "1"} className="w-full">
        <TabsList className="w-full h-auto flex-wrap gap-3 justify-start bg-transparent p-0 mb-0">
          {allCategories.map((category) => (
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

        {allCategories.map((category) => {
          if (category.name === "AI Extraction") {
            return (
              <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
                <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                  {cvData?.metadata?.extractedData || 'No CV data available'}
                </div>
              </TabsContent>
            );
          }

          const sectionContent = getSectionContent(category.name);

          return (
            <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
              <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                {sectionContent || `No data available for ${category.name}`}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;