import { FC, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useCredentialForm } from '@/hooks/use-credential-form';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Check, X, Edit2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

const MyCredentialsPage: FC = () => {
  const { personalInfo } = useCredentialForm();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState<string>("");

  // Get the CV data that contains the ChatGPT response
  const { data: cvData } = useQuery({
    queryKey: ['/api/documents/cv'],
  });

  // Get the categories that will become our tabs
  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const sortedCategories = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);

  // Add AI Extraction as a special category at the end
  const allCategories = [
    ...sortedCategories,
    {
      id: -2,
      name: "Raw JSON",
      description: "Raw JSON data from Azure Document Intelligence",
      required: false,
      displayOrder: 998
    },
    {
      id: -1,
      name: "AI Extraction",
      description: "Complete AI-extracted CV data",
      required: false,
      displayOrder: 999
    }
  ];

  // Get the raw text from the ChatGPT response
  const extractedText = cvData?.metadata?.extractedData || '';

  // Object to store each section's content
  const sections: Record<string, string> = {};

  // Split the text into sections (they're separated by double newlines)
  const sectionTexts = extractedText.split('\n\n');

  // For each section, get its title and content
  sectionTexts.forEach(section => {
    const colonIndex = section.indexOf(':');
    if (colonIndex > -1) {
      const title = section.substring(0, colonIndex).trim();
      const content = section.substring(colonIndex + 1).trim();
      sections[title] = content;
    }
  });

  // Update credential section mutation
  const updateCredentialMutation = useMutation({
    mutationFn: async ({ section, content }: { section: string; content: string }) => {
      const response = await fetch('/api/credentials/update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section, content }),
      });

      if (!response.ok) {
        throw new Error('Failed to update credentials');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/documents/cv'] });
      toast({
        title: "Success",
        description: "Credential section updated successfully",
      });
      setEditingSection(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update credential section",
        variant: "destructive",
      });
    },
  });

  const handleEdit = (section: string, content: string) => {
    setEditingSection(section);
    setEditedContent(content);
  };

  const handleSave = async (section: string) => {
    await updateCredentialMutation.mutateAsync({
      section,
      content: editedContent,
    });
  };

  const handleCancel = () => {
    setEditingSection(null);
    setEditedContent("");
  };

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
          // For the Raw JSON tab, show the complete metadata
          if (category.name === "Raw JSON") {
            return (
              <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
                <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                  {JSON.stringify(cvData?.metadata || {}, null, 2)}
                </div>
              </TabsContent>
            );
          }

          // For the AI Extraction tab, show the complete text
          if (category.name === "AI Extraction") {
            return (
              <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
                <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                  {extractedText || 'No CV data available'}
                </div>
              </TabsContent>
            );
          }

          // For each regular tab, show its content with edit capability
          return (
            <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
              <div className="space-y-4">
                {sections[category.name] ? (
                  <div className="relative bg-muted p-4 rounded-md">
                    {editingSection === category.name ? (
                      <div className="space-y-4">
                        <Input
                          as="textarea"
                          className="min-h-[200px] font-mono text-sm w-full"
                          value={editedContent}
                          onChange={(e) => setEditedContent(e.target.value)}
                        />
                        <div className="flex gap-2 justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleCancel}
                            disabled={updateCredentialMutation.isPending}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleSave(category.name)}
                            disabled={updateCredentialMutation.isPending}
                          >
                            {updateCredentialMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                            ) : (
                              <Check className="h-4 w-4 mr-1" />
                            )}
                            Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="whitespace-pre-wrap font-mono text-sm">
                          {sections[category.name]}
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="absolute top-2 right-2"
                          onClick={() => handleEdit(category.name, sections[category.name])}
                        >
                          <Edit2 className="h-4 w-4 mr-1" />
                          Edit
                        </Button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground p-4">
                    No data available for {category.name}
                  </div>
                )}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;