import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileText, Calendar, Award, KeyRound, AlignLeft } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface DocumentAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysisData: {
    textLength: number;
    extractedFields: number;
    datesFound: string[];
    licensesFound: string[];
    keyInformation: Array<{ key: string; value: string }>;
    fullText?: string;
  } | null;
}

export function DocumentAnalysisModal({
  isOpen,
  onClose,
  analysisData,
}: DocumentAnalysisModalProps) {
  if (!analysisData) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Document Analysis Results</DialogTitle>
          <DialogDescription>
            Here's what we extracted from your document
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="extracted" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="extracted">Extracted Information</TabsTrigger>
            <TabsTrigger value="full">Full Document Text</TabsTrigger>
          </TabsList>

          <TabsContent value="extracted">
            <ScrollArea className="h-[50vh] rounded-md border p-4">
              <div className="space-y-6">
                {/* Document Overview */}
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    Analyzed {analysisData.textLength.toLocaleString()} characters of text
                  </span>
                </div>

                {/* Key Information Section */}
                {analysisData.keyInformation.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-5 w-5" />
                      <h3 className="font-semibold">Key Information</h3>
                    </div>
                    <div className="ml-7 space-y-2">
                      {analysisData.keyInformation.map((item, index) => (
                        <div key={index} className="grid grid-cols-2 gap-2 text-sm">
                          <span className="font-medium">{item.key}</span>
                          <span>{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Dates Section */}
                {analysisData.datesFound.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-5 w-5" />
                      <h3 className="font-semibold">Dates Found</h3>
                    </div>
                    <ul className="ml-7 list-disc space-y-1">
                      {analysisData.datesFound.map((date, index) => (
                        <li key={index} className="text-sm">
                          {date}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Licenses Section */}
                {analysisData.licensesFound.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Award className="h-5 w-5" />
                      <h3 className="font-semibold">Licenses & Certifications</h3>
                    </div>
                    <ul className="ml-7 list-disc space-y-1">
                      {analysisData.licensesFound.map((license, index) => (
                        <li key={index} className="text-sm">
                          {license}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="full">
            <ScrollArea className="h-[50vh] rounded-md border p-4">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <AlignLeft className="h-5 w-5" />
                  <h3 className="font-semibold">Complete Document Text</h3>
                </div>
                <pre className="whitespace-pre-wrap text-sm">
                  {analysisData.fullText || 'No text content available'}
                </pre>
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}