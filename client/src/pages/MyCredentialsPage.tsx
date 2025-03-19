import { FC, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useCredentialForm } from '@/hooks/use-credential-form';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Check, X, Edit2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

interface CVMetadata {
  extractedData: any; // Changed to any to handle potential object
  processingMetadata?: {
    endTime: string;
  };
  version?: string;
}

interface EditingState {
  section: string;
  lineIndex: number;
}

const MyCredentialsPage: FC = () => {
  const { personalInfo } = useCredentialForm();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<EditingState | null>(null);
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

  // Object to store each section's content as arrays of lines
  const sections: Record<string, string[]> = {};

  // Get the raw text from the ChatGPT response
  const rawText = cvData?.metadata?.extractedData;
  console.log('Raw CV Data:', rawText);
  console.log('Type of CV Data:', typeof rawText);

  // Only try to parse if we have text
  if (rawText && typeof rawText === 'string') {
    const sectionTexts = rawText.split('\n\n');
    sectionTexts.forEach(section => {
      const colonIndex = section.indexOf(':');
      if (colonIndex > -1) {
        const title = section.substring(0, colonIndex).trim();
        const content = section.substring(colonIndex + 1).trim();
        sections[title] = content.split('\n').map(line => line.trim()).filter(Boolean);
      }
    });
  }

  // Update credential line mutation
  const updateCredentialMutation = useMutation({
    mutationFn: async ({ section, content, lineIndex }: { section: string; content: string; lineIndex: number }) => {
      const currentLines = sections[section];
      const updatedLines = [...currentLines];
      updatedLines[lineIndex] = content;

      const response = await fetch('/api/credentials/update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section,
          content: updatedLines.join('\n')
        }),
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
        description: "Credential line updated successfully",
      });
      setEditing(null);
      setEditedContent("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update credential line",
        variant: "destructive",
      });
    },
  });

  const handleEdit = (section: string, content: string, lineIndex: number) => {
    setEditing({ section, lineIndex });
    setEditedContent(content);
  };

  const handleSave = async () => {
    if (!editing) return;

    await updateCredentialMutation.mutateAsync({
      section: editing.section,
      content: editedContent,
      lineIndex: editing.lineIndex
    });
  };

  const handleCancel = () => {
    setEditing(null);
    setEditedContent("");
  };

  const renderLine = (section: string, line: string, index: number) => {
    const isEditing = editing?.section === section && editing?.lineIndex === index;

    if (isEditing) {
      return (
        <div key={index} className="relative space-y-2">
          <Textarea
            className="min-h-[60px] font-mono text-sm w-full resize-none"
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
              onClick={handleSave}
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
      );
    }

    return (
      <div key={index} className="relative group py-1">
        <div className="font-mono text-sm whitespace-pre-wrap pr-12">
          {line}
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="absolute top-1/2 right-2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={() => handleEdit(section, line, index)}
        >
          <Edit2 className="h-3 w-3" />
        </Button>
      </div>
    );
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

        {cvData?.metadata?.extractedData ? (
          allCategories.map((category) => {
            // For the Raw JSON tab
            if (category.name === "Raw JSON") {
              return (
                <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
                  <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                    {JSON.stringify(cvData?.metadata || {}, null, 2)}
                  </div>
                </TabsContent>
              );
            }

            // For the AI Extraction tab
            if (category.name === "AI Extraction") {
              return (
                <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
                  <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                    {JSON.stringify(cvData?.metadata?.extractedData || 'No CV data available', null, 2)}
                  </div>
                </TabsContent>
              );
            }

            // For each regular tab
            return (
              <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
                <div className="space-y-4">
                  {sections[category.name]?.length > 0 ? (
                    <div className="bg-muted p-4 rounded-md divide-y divide-border">
                      {sections[category.name].map((line, index) =>
                        renderLine(category.name, line, index)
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
          })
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