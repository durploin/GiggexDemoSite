import { FC, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useCredentialForm } from '@/hooks/use-credential-form';
import { Button } from "@/components/ui/button";
import { Pencil, Check, X } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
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

  // Get the CV data that contains the ChatGPT response
  const { data: cvData } = useQuery({
    queryKey: ['/api/documents/cv'],
  });

  // Get the categories that will become our tabs
  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const sortedCategories = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);

  // Add Raw JSON and AI Extraction as special categories at the end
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
  // Ensure we have a string, even if empty
  const extractedText = typeof cvData?.metadata?.extractedData === 'string' 
    ? cvData.metadata.extractedData 
    : '';

  // Track which sections are being edited
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState<string>('');

  // Object to store each section's content
  const sections: Record<string, string> = {};

  if (extractedText) {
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
  }

  // Handle starting edit mode
  const handleEdit = (categoryName: string, content: string) => {
    setEditingSection(categoryName);
    setEditedContent(content);
  };

  // Handle saving edits
  const handleSave = async (categoryName: string) => {
    try {
      // Here you would typically make an API call to save the changes
      // For now, we'll just update the local state
      sections[categoryName] = editedContent;

      toast({
        title: "Changes saved",
        description: "Your edits have been saved successfully."
      });

      setEditingSection(null);
      setEditedContent('');

      // Invalidate queries to refresh the data
      queryClient.invalidateQueries({ queryKey: ['/api/documents/cv'] });
    } catch (error) {
      toast({
        title: "Error saving changes",
        description: "Failed to save your edits. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Handle canceling edits
  const handleCancel = () => {
    setEditingSection(null);
    setEditedContent('');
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

          // For each regular tab, show editable section content
          const isEditing = editingSection === category.name;
          const content = sections[category.name];

          return (
            <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
              <div className="bg-muted p-4 rounded-md">
                <div className="flex items-start justify-between gap-4">
                  {isEditing ? (
                    <div className="flex-1">
                      <Textarea
                        value={editedContent}
                        onChange={(e) => setEditedContent(e.target.value)}
                        className="min-h-[200px] font-mono text-sm"
                      />
                      <div className="flex items-center gap-2 mt-4">
                        <Button
                          size="sm"
                          onClick={() => handleSave(category.name)}
                          className="flex items-center gap-1"
                        >
                          <Check className="w-4 h-4" />
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleCancel}
                          className="flex items-center gap-1"
                        >
                          <X className="w-4 h-4" />
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="whitespace-pre-wrap font-mono text-sm flex-1">
                        {content || `No data available for ${category.name}`}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleEdit(category.name, content || '')}
                        className="flex items-center gap-1"
                      >
                        <Pencil className="w-4 h-4" />
                        Edit
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;