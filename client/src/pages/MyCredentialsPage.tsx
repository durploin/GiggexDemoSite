import { FC, useState } from 'react';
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
  const { personalInfo, setPersonalInfo } = useCredentialForm();

  const { data: cvData } = useQuery({
    queryKey: ['/api/documents/cv'],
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
            {category.name === 'Immigration' ? (
                <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                  {cvData?.metadata?.extractedData || 'No CV data available'}
                </div>
              ) : (
                <p className="text-muted-foreground">This tab will be updated in the next step.</p>
              )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;