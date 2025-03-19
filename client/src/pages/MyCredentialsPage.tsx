import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

const MyCredentialsPage: FC = () => {
  // Get the CV data that contains the ChatGPT response
  const { data: cvData } = useQuery({
    queryKey: ['/api/documents/cv'],
  });

  // Only showing AI Extraction tab for now
  const tabs = [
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
      <Tabs defaultValue="-1" className="w-full">
        <TabsList className="w-full h-auto flex-wrap gap-3 justify-start bg-transparent p-0 mb-0">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id.toString()}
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
              {tab.name}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="h-px w-full bg-border mt-3" />

        {cvData?.metadata?.parsedFields?.experience ? (
          <TabsContent value="-1" className="mt-6">
            <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
              {cvData.metadata.parsedFields.experience[0].responsibilities.join('\n')}
            </div>
          </TabsContent>
        ) : (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;