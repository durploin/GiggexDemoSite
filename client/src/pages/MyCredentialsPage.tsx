import { FC, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useCredentialForm } from '@/hooks/use-credential-form';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Check, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

interface EditingState {
  section: string;
  lineIndex: number;
}

interface CVMetadata {
  azureResponse?: any;
  extractedData?: any;
  processingStatus?: string;
}

interface CVData {
  url?: string;
  metadata?: CVMetadata;
}

const MyCredentialsPage: FC = () => {
  const { personalInfo } = useCredentialForm();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<EditingState | null>(null);
  const [editedContent, setEditedContent] = useState<string>("");

  // Get both Azure and GPT-processed CV data
  const { data: cvData = {} as CVData, isLoading: isCVLoading } = useQuery<CVData>({
    queryKey: ['/api/documents/cv'],
  });

  // Get the categories that will become our tabs
  const { data: categories = [], isLoading: isCategoriesLoading } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const sortedCategories = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);

  // Add special categories for raw data viewing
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
      description: "Complete AI-extracted CV data from ChatGPT",
      required: false,
      displayOrder: 999
    }
  ];

  // Object to store each section's content as arrays of lines
  const sections: Record<string, string[]> = {};
  
  // Log the actual type and content for debugging
  console.log('extractedData type:', typeof cvData?.metadata?.extractedData);
  console.log('extractedData content:', cvData?.metadata?.extractedData);
  
  // Handle the extractedData which could be nested inside an object after our fix
  const actualExtractedData = cvData?.metadata?.extractedData?.extractedData || cvData?.metadata?.extractedData;
  
  if (actualExtractedData) {
    if (typeof actualExtractedData === 'string') {
      // Handle string format - split by double newlines
      const extractedText = actualExtractedData;
      const sectionTexts = extractedText.split('\n\n');
      
      // For each section, get its title and content
      sectionTexts.forEach((section: string) => {
        const colonIndex = section.indexOf(':');
        if (colonIndex > -1) {
          const title = section.substring(0, colonIndex).trim();
          const content = section.substring(colonIndex + 1).trim();
          sections[title] = content.split('\n').map((line: string) => line.trim()).filter(Boolean);
        }
      });
    } else if (typeof actualExtractedData === 'object' && actualExtractedData !== null) {
      // Handle object format - assume each key is a section title
      const extractedData = actualExtractedData;
      
      // Process each section in the object
      Object.entries(extractedData).forEach(([key, value]) => {
        if (typeof value === 'string') {
          // If value is a string, split it by lines
          sections[key] = value.split('\n').map(line => line.trim()).filter(Boolean);
        } else if (Array.isArray(value)) {
          // If value is already an array, use it directly
          sections[key] = value.map(item => 
            typeof item === 'string' ? item.trim() : JSON.stringify(item)
          ).filter(Boolean);
        } else if (value && typeof value === 'object') {
          // If value is a nested object, stringify it
          sections[key] = [JSON.stringify(value, null, 2)];
        }
      });
    }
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
      <div 
        key={index} 
        className="relative py-1 cursor-pointer hover:bg-accent/50 rounded px-2 transition-colors"
        onClick={() => handleEdit(section, line, index)}
      >
        <div className="font-mono text-sm whitespace-pre-wrap">
          {line}
        </div>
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

        {allCategories.map((category) => {
          // For the Raw JSON tab, show the complete metadata response (debugging)
          if (category.name === "Raw JSON") {
            return (
              <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
                <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                  <h3 className="text-md font-semibold mb-2">Complete Metadata Object:</h3>
                  {JSON.stringify(cvData?.metadata || {}, null, 2)}
                  
                  <h3 className="text-md font-semibold mt-6 mb-2">Azure Response:</h3>
                  {JSON.stringify(cvData?.metadata?.azureResponse || {}, null, 2)}
                </div>
              </TabsContent>
            );
          }

          // For the AI Extraction tab, show the complete ChatGPT response
          if (category.name === "AI Extraction") {
            // Handle both string and object formats, and handle nested extractedData after our fix
            const realExtractedData = cvData?.metadata?.extractedData?.extractedData || cvData?.metadata?.extractedData;
            const extractedDataDisplay = typeof realExtractedData === 'string'
              ? realExtractedData
              : JSON.stringify(realExtractedData, null, 2);
              
            // Check for CV data processing status
            const isProcessing = cvData?.metadata?.processingStatus === 'uploading' || 
                               cvData?.metadata?.processingStatus === 'processing';
            
            return (
              <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
                {isCVLoading ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <span className="ml-2">Loading CV data...</span>
                  </div>
                ) : isProcessing ? (
                  <div className="flex flex-col items-center justify-center p-8">
                    <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
                    <span className="text-center">Your CV is being processed. This may take a minute...</span>
                    <span className="text-center text-sm text-muted-foreground mt-1">
                      The CV data will automatically appear when processing is complete.
                    </span>
                  </div>
                ) : (
                  <div className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md">
                    {extractedDataDisplay || 'No CV data available. Please upload a CV document.'}
                  </div>
                )}
              </TabsContent>
            );
          }

          // For each regular tab, show its content with line-by-line edit capability
          // Check for CV data processing status
          const isProcessing = cvData?.metadata?.processingStatus === 'uploading' || 
                             cvData?.metadata?.processingStatus === 'processing';
                             
          return (
            <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
              {isCVLoading ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <span className="ml-2">Loading CV data...</span>
                </div>
              ) : isProcessing ? (
                <div className="flex flex-col items-center justify-center p-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
                  <span className="text-center">Your CV is being processed. This may take a minute...</span>
                  <span className="text-center text-sm text-muted-foreground mt-1">
                    The CV data will automatically appear when processing is complete.
                  </span>
                </div>
              ) : (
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
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;