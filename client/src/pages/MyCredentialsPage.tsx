import { FC, useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useCredentialForm } from '@/hooks/use-credential-form';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Check, X, Edit2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { mapCVData } from '@/lib/mapCVData';
import { extractAndCategorizeContent } from '@/lib/comprehensiveExtraction';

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

interface CVData {
  url: string;
  metadata?: {
    extractedData?: string | object;
    processingStatus?: string;
    thumbnailPath?: string;
    [key: string]: any;
  };
}

const MyCredentialsPage: FC = () => {
  const { personalInfo } = useCredentialForm();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<EditingState | null>(null);
  const [editedContent, setEditedContent] = useState<string>("");

  // Mutation for reprocessing the CV with the latest identification data
  const reprocessCvMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/documents/cv/reprocess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to reprocess CV');
      }
      return response.json();
    },
    onSuccess: (data) => {
      console.log('CV reprocessed successfully:', data);
      refetchCvData(); // Refresh consolidated credentials data after reprocessing
      toast({
        title: "Credentials Updated",
        description: "Your credentials have been updated with the latest document data.",
        variant: "default",
      });
    },
    onError: (error) => {
      console.error('Error reprocessing CV:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update your CV with identification data",
        variant: "destructive",
      });
    }
  });

  // Get consolidated credentials data from all document sources
  const { data: cvData, refetch: refetchCvData } = useQuery<CVData>({
    queryKey: ['/api/credentials/consolidated'],
    refetchOnWindowFocus: false, // Stop automatic refetching
    refetchInterval: false, // Stop polling that's causing reprocessing
    staleTime: 60000, // Cache for 1 minute
    cacheTime: 300000, // Cache for 5 minutes
  });

  // Get individual documents for highlighting
  const { data: documents = [] } = useQuery<any[]>({
    queryKey: ['/api/documents'],
  });

  // Create comprehensive mapping of document types to categories
  const categoryDocumentCount = documents.reduce((acc: Record<string, number>, doc: any) => {
    const categoryMapping: Record<string, string> = {
      // Education documents
      'transcript': 'Education',
      'diploma': 'Education',
      
      // Health and screening documents
      'vaccination': 'Screening and Health',
      'immunization': 'Screening and Health', 
      'immun_rec': 'Screening and Health',
      'hep_b': 'Screening and Health',
      'n95_fit': 'Screening and Health',
      'clinical_trials': 'Screening and Health',
      
      // Licenses  
      'medical_license': 'Licenses',
      'nursing_license': 'Licenses',
      'med_lic': 'Licenses',
      
      // Certifications and clinical competencies
      'clin_comp': 'Certifications',
      'certification': 'Certifications',
      'bls_cert': 'Certifications',
      'acls_cert': 'Certifications',
      'pals_cert': 'Certifications',
      'nrp_cert': 'Certifications',
      
      // Compliance documents
      'hipaa': 'Compliance'
    };
    
    const category = categoryMapping[doc.document_type];
    if (category) {
      acc[category] = (acc[category] || 0) + 1;
    }
    return acc;
  }, {});

  // Mutation for processing pending documents
  const processPendingMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/credentials/process-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to process pending documents');
      }
      return response.json();
    },
    onSuccess: (data) => {
      console.log('Pending documents processed successfully:', data);
      refetchCvData(); // Refresh consolidated credentials data after processing
      toast({
        title: "Documents Processed",
        description: `Successfully processed ${data.processedCount} documents.`,
        variant: "default",
      });
    },
    onError: (error) => {
      console.error('Error processing pending documents:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to process pending documents",
        variant: "destructive",
      });
    }
  });

  // Use useEffect instead of onSuccess for compatibility with this version of react-query
  // But use a ref to prevent infinite loop
  const hasTriggeredReprocess = useRef(false);
  
  useEffect(() => {
    if (cvData?.metadata?.extractedData) {
      const extractedText = cvData.metadata.extractedData;
      console.log('Extracted text:', extractedText.substring(0, 100) + '...');
      
      // Parse sections
      const sections = mapCVData(extractedText);
      console.log('Processed sections:', Object.keys(sections));
      
      // Never auto-reprocess to prevent data loss
      console.log('CV reprocessing check:', { shouldReprocess: false, consolidationLocked: true });
    }
  }, [cvData?.metadata?.extractedData]);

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

  // Debug the CV data object
  console.log('CV Data received:', cvData);
  
  // Get the raw text from the ChatGPT response
  const extractedText = typeof cvData?.metadata?.extractedData === 'string' 
    ? cvData?.metadata?.extractedData 
    : '';
    
  console.log('Extracted text:', extractedText ? extractedText.substring(0, 100) + '...' : 'No extracted text');

  // Object to store each section's content as arrays of lines
  const sections: Record<string, string[]> = {};

  if (extractedText) {
    try {
      // Create predefined sections to match database categories
      const predefinedSections = [
        "Identification",
        "Education",
        "Licenses",
        "Certifications",
        "Professional Experience",
        "Screening and Health",
        "Medical Employment",
        "Insurance",
        "Teaching",
        "Payer Credentials",
        "Skills & Interests",
        "Compliance",
        "Professional Activities",
        "Research",
        "Additional Qualifications",
        "Immigration"
      ];
      
      predefinedSections.forEach(section => {
        sections[section] = [];
      });
      
      // Find all section positions first
      const sectionPositions: {[key: string]: {start: number, end: number}} = {};
      
      // First pass: find all section start positions
      predefinedSections.forEach(sectionName => {
        const sectionHeader = `${sectionName}:`;
        const sectionStart = extractedText.indexOf(sectionHeader);
        
        if (sectionStart !== -1) {
          sectionPositions[sectionName] = {
            start: sectionStart,
            end: extractedText.length // Default end position, will update in second pass
          };
        }
      });
      
      // Second pass: determine end positions based on the next section start
      const sortedSectionNames = Object.keys(sectionPositions).sort(
        (a, b) => sectionPositions[a].start - sectionPositions[b].start
      );
      
      for (let i = 0; i < sortedSectionNames.length; i++) {
        const currentSection = sortedSectionNames[i];
        const nextSection = sortedSectionNames[i + 1];
        
        if (nextSection) {
          sectionPositions[currentSection].end = sectionPositions[nextSection].start;
        }
      }
      
      // Extract content for each section
      Object.entries(sectionPositions).forEach(([sectionName, {start, end}]) => {
        const sectionHeaderLength = `${sectionName}:`.length;
        
        // Get the section content
        let content = extractedText.substring(start + sectionHeaderLength, end).trim();
        
        // For the Identification section, filter out any education-related content
        if (sectionName === "Identification") {
          // Split by double newline which usually separates subsections
          const subSections = content.split(/\n\n+/);
          
          // Filter out anything that looks like education information
          const filteredSubSections = subSections.filter(subsection => {
            const lowerSubsection = subsection.toLowerCase();
            return !(
              lowerSubsection.includes("education") || 
              lowerSubsection.includes("college") || 
              lowerSubsection.includes("university") || 
              lowerSubsection.includes("degree") ||
              lowerSubsection.includes("diploma") ||
              lowerSubsection.includes("school")
            );
          });
          
          content = filteredSubSections.join('\n\n');
        }
        
        sections[sectionName] = content.split('\n').map(line => line.trim()).filter(Boolean);
      });
      
      // Special case for handling unknown or unlisted sections
      // If we find text that looks like "SectionName: content" but isn't in our predefined list
      const regex = /\n([A-Z][A-Za-z\s&]+):\s*(.*?)(?=\n[A-Z][A-Za-z\s&]+:|$)/gs;
      let match;
      
      while ((match = regex.exec(extractedText)) !== null) {
        const possibleSectionName = match[1].trim();
        
        // Check if this section wasn't already processed
        if (!predefinedSections.includes(possibleSectionName) && match[2]) {
          // Try to map this section to one of our categories
          let mappedSectionName = possibleSectionName;
          
          // Map common alternative names to our categories
          if (/experience|employment|work history/i.test(possibleSectionName)) {
            mappedSectionName = "Professional Experience";
          } else if (/education|academic|university|college|school/i.test(possibleSectionName)) {
            mappedSectionName = "Education";
          } else if (/certification|certified|certificate/i.test(possibleSectionName)) {
            mappedSectionName = "Certifications";
          } else if (/license|licensed/i.test(possibleSectionName)) {
            mappedSectionName = "Licenses";
          } else if (/skill|proficienc|expertise|abilit/i.test(possibleSectionName)) {
            mappedSectionName = "Skills & Interests";
          }
          
          // Only add if it maps to one of our predefined sections
          if (predefinedSections.includes(mappedSectionName)) {
            const content = match[2].trim();
            if (content) {
              sections[mappedSectionName] = [
                ...(sections[mappedSectionName] || []),
                ...content.split('\n').map(line => line.trim()).filter(Boolean)
              ];
            }
          }
        }
      }
      
      // Use comprehensive extraction system
      const extractedSections = extractAndCategorizeContent(documents || []);
      
      // Merge with existing sections
      Object.entries(extractedSections).forEach(([sectionName, content]) => {
        if (content.length > 0) {
          sections[sectionName] = [...(sections[sectionName] || []), ...content];
        }
      });

      // LEGACY PROCESSING (keeping for CV data) - can be removed later
      if (documents && documents.length > 0) {
        documents.forEach(doc => {
          if (doc.metadata?.extractedData && typeof doc.metadata.extractedData === 'string') {
            const data = doc.metadata.extractedData;
            
            // Look for professional experience content
            if (data.includes('Professional Experience:')) {
              const lines = data.split('\n');
              let inProfExp = false;
              const profExpContent: string[] = [];
              
              for (const line of lines) {
                if (line.trim() === 'Professional Experience:') {
                  inProfExp = true;
                  continue;
                }
                if (inProfExp && line.trim() && !line.includes(':')) {
                  profExpContent.push(line.trim());
                } else if (inProfExp && line.includes(':') && !line.includes('Professional Experience:')) {
                  break;
                }
              }
              
              if (profExpContent.length > 0) {
                sections['Professional Experience'].push(...profExpContent);
              }
            }

            // Look for education content
            if (data.includes('Education:')) {
              const lines = data.split('\n');
              let inEducation = false;
              const educationContent: string[] = [];
              
              for (const line of lines) {
                if (line.trim() === 'Education:') {
                  inEducation = true;
                  continue;
                }
                if (inEducation && line.trim() && !line.includes(':')) {
                  educationContent.push(line.trim());
                } else if (inEducation && line.includes(':') && !line.includes('Education:')) {
                  break;
                }
              }
              
              if (educationContent.length > 0) {
                sections['Education'].push(...educationContent);
              }
            }

            // For BLS and certification documents, extract education-related content
            if (doc.document_type === 'bls_cert' || doc.document_type === 'clin_comp' || 
                doc.file_name.toLowerCase().includes('certification') ||
                doc.file_name.toLowerCase().includes('bls')) {
              
              // Extract certifications content for Education tab
              if (data.includes('Certifications:')) {
                const lines = data.split('\n');
                let inCertifications = false;
                const certificationContent: string[] = [];
                
                for (const line of lines) {
                  if (line.trim() === 'Certifications:') {
                    inCertifications = true;
                    continue;
                  }
                  if (inCertifications && line.trim() && !line.includes(':')) {
                    certificationContent.push(line.trim());
                  } else if (inCertifications && line.includes(':') && !line.includes('Certifications:')) {
                    break;
                  }
                }
                
                if (certificationContent.length > 0) {
                  sections['Education'].push(`Education from ${doc.file_name}:`, ...certificationContent);
                }
              }
              
              // Also add any general educational content from these documents
              const educationLines = data.split('\n').filter(line => {
                const lowerLine = line.toLowerCase();
                return line.trim() && 
                       !line.includes('Professional Experience:') && 
                       !line.includes('Certifications:') &&
                       (lowerLine.includes('program') || 
                        lowerLine.includes('curriculum') || 
                        lowerLine.includes('training') ||
                        lowerLine.includes('course') ||
                        lowerLine.includes('education'));
              });
              
              if (educationLines.length > 0) {
                sections['Education'].push(`Training from ${doc.file_name}:`, ...educationLines);
              }
            }
          } else if (!doc.metadata?.extractedData) {
            // Document hasn't been processed yet - add to appropriate section based on document type
            const docInfo = `${doc.file_name} (Document not yet processed)`;
            
            if (doc.document_type === 'academic_transcript' || doc.document_type === 'diploma' || 
                doc.file_name.toLowerCase().includes('education') || 
                doc.file_name.toLowerCase().includes('transcript') ||
                doc.file_name.toLowerCase().includes('certification')) {
              sections['Education'].push(docInfo);
            } else if (doc.document_type === 'bls_cert' || doc.document_type === 'clin_comp') {
              sections['Certifications'].push(docInfo);
            }
          }
        });
      }

      console.log('Processed sections:', Object.keys(sections).filter(s => sections[s].length > 0));
    } catch (error) {
      console.error('Error processing CV data:', error);
    }
  }

  // Update credential line mutation
  const updateCredentialMutation = useMutation({
    mutationFn: async ({ section, content, lineIndex }: { section: string; content: string; lineIndex: number }) => {
      const currentLines = sections[section] || [];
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
      // Calculate approximate number of lines in the content
      const lineCount = editedContent.split('\n').length;
      // Set a reasonable min height based on line count, with a minimum of 80px
      const minHeight = Math.max(lineCount * 24, 80);
      
      return (
        <div key={index} className="relative space-y-2">
          <Textarea
            className="font-mono text-sm w-full resize-vertical"
            style={{ minHeight: `${minHeight}px` }}
            autoFocus
            value={editedContent}
            onChange={(e) => {
              setEditedContent(e.target.value);
              // Auto-resize the textarea based on content
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.max(e.target.scrollHeight, minHeight)}px`;
            }}
            onFocus={(e) => {
              // Set initial height when focused
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.max(e.target.scrollHeight, minHeight)}px`;
            }}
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
        className="relative group py-1 cursor-pointer hover:bg-muted/60 transition-colors"
        onClick={() => handleEdit(section, line, index)}
      >
        <div className="font-mono text-sm whitespace-pre-wrap">
          {line}
        </div>
      </div>
    );
  };

  const handleManualReprocess = () => {
    hasTriggeredReprocess.current = true;
    reprocessCvMutation.mutate();
    toast({
      title: "Processing Credentials", 
      description: "Your credentials are being updated with data from all uploaded documents...",
    });
  };

  const handleProcessPending = () => {
    processPendingMutation.mutate();
    toast({
      title: "Processing Pending Documents",
      description: "Extracting data from unprocessed documents...",
    });
  };

  // Function to determine completion status for category tabs
  const getCategoryStatus = (categoryName: string) => {
    const hasDataFromCV = sections[categoryName] && sections[categoryName].length > 0;
    const hasIndividualDocs = categoryDocumentCount[categoryName] > 0;
    
    // Skip special categories that don't represent actual content sections
    if (categoryName === "Raw JSON" || categoryName === "AI Extraction") {
      return "complete"; // Always show as complete since they have data if CV exists
    }
    
    if (hasDataFromCV || hasIndividualDocs) {
      return "complete"; // Green - has data from CV or individual documents
    }
    
    return "empty"; // Gray - no data
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">My Credentials</h1>
        <div className="flex gap-2">
          <Button 
            onClick={handleManualReprocess}
            disabled={reprocessCvMutation.isPending}
          >
            {reprocessCvMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                Refresh All Credentials
              </>
            )}
          </Button>
          
          {(cvData?.metadata?.unprocessedDocuments > 0 || 
            (cvData?.metadata?.extractedData && 
             cvData.metadata.extractedData.includes('"status": "stored"'))) && (
            <Button 
              variant="outline"
              onClick={handleProcessPending}
              disabled={processPendingMutation.isPending}
            >
              {processPendingMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing {cvData.metadata.unprocessedDocuments} docs...
                </>
              ) : (
                <>
                  Process {cvData.metadata.unprocessedDocuments} Pending Documents
                </>
              )}
            </Button>
          )}
        </div>
      </div>
      
      <Tabs defaultValue={sortedCategories[0]?.id.toString() || "1"} className="w-full">
        <TabsList className="w-full h-auto flex-wrap gap-3 justify-start bg-transparent p-0 mb-0">
          {allCategories.map((category) => {
            const status = getCategoryStatus(category.name);
            const hasData = status === "complete";
            
            return (
              <TabsTrigger
                key={category.id}
                value={category.id.toString()}
                className={cn(
                  "border-2 rounded-none px-4 py-2 transition-colors whitespace-nowrap",
                  "data-[state=active]:shadow-none",
                  // Border colors
                  hasData ? "border-green-500" : "border-gray-300",
                  // Inactive state colors
                  hasData 
                    ? "bg-green-50 text-green-700 hover:bg-green-100"
                    : "hover:bg-accent hover:text-accent-foreground",
                  // Active state colors
                  hasData
                    ? "data-[state=active]:bg-green-500 data-[state=active]:text-white data-[state=active]:border-green-500"
                    : "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary"
                )}
              >
                {category.name}
              </TabsTrigger>
            );
          })}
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

          // For each regular tab, show its content with line-by-line edit capability
          return (
            <TabsContent key={category.id} value={category.id.toString()} className="mt-6">
              <div className="space-y-4">
                {sections[category.name]?.length > 0 ? (
                  <div className="bg-muted p-4 rounded-md divide-y divide-border">
                    {sections[category.name].map((line, index) => 
                      renderLine(category.name, line, index)
                    )}
                  </div>
                ) : categoryDocumentCount[category.name] > 0 ? (
                  <div className="space-y-3 p-4">
                    <p className="text-green-600 font-medium">
                      {categoryDocumentCount[category.name]} document{categoryDocumentCount[category.name] > 1 ? 's' : ''} uploaded in this category
                    </p>
                    {documents
                      .filter(doc => {
                        const categoryMapping: Record<string, string> = {
                          'transcript': 'Education', 'diploma': 'Education',
                          'vaccination': 'Screening and Health', 'immunization': 'Screening and Health', 
                          'immun_rec': 'Screening and Health', 'hep_b': 'Screening and Health',
                          'n95_fit': 'Screening and Health', 'clinical_trials': 'Screening and Health',
                          'medical_license': 'Licenses', 'nursing_license': 'Licenses', 'med_lic': 'Licenses',
                          'clin_comp': 'Certifications', 'certification': 'Certifications',
                          'bls_cert': 'Certifications', 'acls_cert': 'Certifications',
                          'pals_cert': 'Certifications', 'nrp_cert': 'Certifications',
                          'hipaa': 'Compliance'
                        };
                        return categoryMapping[doc.document_type] === category.name;
                      })
                      .map(doc => (
                        <div key={doc.id} className="p-3 border rounded-lg bg-gray-50">
                          <p className="font-medium text-sm">{doc.file_name}</p>
                          <p className="text-xs text-gray-600">Document Type: {doc.document_type}</p>
                          <p className="text-xs text-gray-600">Uploaded: {new Date(doc.created_at).toLocaleDateString()}</p>
                          {doc.metadata?.extractedData && (
                            <div className="mt-2 text-xs text-gray-700 bg-white p-2 rounded border">
                              <p className="font-medium">Extracted Content:</p>
                              <p className="whitespace-pre-wrap">
                                {typeof doc.metadata.extractedData === 'string' 
                                  ? doc.metadata.extractedData.substring(0, 300) + (doc.metadata.extractedData.length > 300 ? '...' : '')
                                  : JSON.stringify(doc.metadata.extractedData, null, 2).substring(0, 300) + '...'
                                }
                              </p>
                            </div>
                          )}
                          {doc.metadata?.processingStatus && (
                            <p className="text-xs text-blue-600 mt-1">Processing Status: {doc.metadata.processingStatus}</p>
                          )}
                        </div>
                      ))
                    }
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