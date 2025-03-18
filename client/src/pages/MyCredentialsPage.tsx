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

  // Split the extracted text into sections
  const extractedText = cvData?.metadata?.extractedData || '';
  const sections: Record<string, string> = {};

  // Split by double newlines to separate sections
  const sectionTexts = extractedText.split('\n\n');
  sectionTexts.forEach(section => {
    const colonIndex = section.indexOf(':');
    if (colonIndex > -1) {
      const title = section.substring(0, colonIndex).trim();
      const content = section.substring(colonIndex + 1).trim();
      sections[title] = content;
    }
  });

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
          // Show the complete text in the AI Extraction tab
          if (category.name === "AI Extraction") {
            return (
              <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
                <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                  {extractedText || 'No CV data available'}
                </div>
              </TabsContent>
            );
          }

          // For each regular tab, show only its matching section
          return (
            <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
              <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                {sections[category.name] || `No data available for ${category.name}`}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;