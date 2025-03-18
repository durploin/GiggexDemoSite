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

  // Simple function to get section content - no regex, just basic string operations
  const getSectionContent = (categoryName: string) => {
    if (!cvData?.metadata?.extractedData) return null;

    const fullText = cvData.metadata.extractedData;
    const searchHeader = `${categoryName}:`;

    // Find the start of our section
    const startIndex = fullText.indexOf(searchHeader);
    if (startIndex === -1) return null;

    // Get everything after our header
    const afterHeader = fullText.substring(startIndex + searchHeader.length);

    // Find the next section (starts with a capital letter followed by a colon)
    const nextSectionMatch = afterHeader.match(/\n[A-Z][^:]*:/);

    // If there's a next section, only take content up to that point
    const content = nextSectionMatch 
      ? afterHeader.substring(0, nextSectionMatch.index)
      : afterHeader;

    return content.trim();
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