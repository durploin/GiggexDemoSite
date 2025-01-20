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
import { FileText, Calendar, Award, KeyRound, AlignLeft, CreditCard } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface DriversLicenseInfo {
  state?: string;
  licenseNumber?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  dateOfBirth?: string;
  expirationDate?: string;
  issueDate?: string;
  class?: string;
  restrictions?: string;
  sex?: string;
  height?: string;
  eyeColor?: string;
}

interface DocumentAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysisData: {
    content?: string;
    textLength: number;
    extractedFields: number;
    datesFound: string[];
    licensesFound: string[];
    keyInformation: Array<{ key: string; value: string }>;
    driversLicense?: DriversLicenseInfo;
    confidence?: number;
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
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="extracted">Extracted Information</TabsTrigger>
            <TabsTrigger value="license">Driver's License</TabsTrigger>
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

          <TabsContent value="license">
            <ScrollArea className="h-[50vh] rounded-md border p-4">
              {analysisData.driversLicense ? (
                <div className="space-y-6">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5" />
                    <h3 className="font-semibold">Driver's License Information</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {/* Personal Information */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm text-muted-foreground">Personal Information</h4>
                      {analysisData.driversLicense.fullName && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Full Name</p>
                          <p className="text-sm">{analysisData.driversLicense.fullName}</p>
                        </div>
                      )}
                      {analysisData.driversLicense.dateOfBirth && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Date of Birth</p>
                          <p className="text-sm">{analysisData.driversLicense.dateOfBirth}</p>
                        </div>
                      )}
                      {analysisData.driversLicense.address && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Address</p>
                          <p className="text-sm">{analysisData.driversLicense.address}</p>
                        </div>
                      )}
                    </div>

                    {/* License Information */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm text-muted-foreground">License Details</h4>
                      {analysisData.driversLicense.state && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">State</p>
                          <p className="text-sm">{analysisData.driversLicense.state}</p>
                        </div>
                      )}
                      {analysisData.driversLicense.licenseNumber && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">License Number</p>
                          <p className="text-sm">{analysisData.driversLicense.licenseNumber}</p>
                        </div>
                      )}
                      {analysisData.driversLicense.class && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Class</p>
                          <p className="text-sm">{analysisData.driversLicense.class}</p>
                        </div>
                      )}
                    </div>

                    {/* Dates */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm text-muted-foreground">Important Dates</h4>
                      {analysisData.driversLicense.issueDate && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Issue Date</p>
                          <p className="text-sm">{analysisData.driversLicense.issueDate}</p>
                        </div>
                      )}
                      {analysisData.driversLicense.expirationDate && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Expiration Date</p>
                          <p className="text-sm">{analysisData.driversLicense.expirationDate}</p>
                        </div>
                      )}
                    </div>

                    {/* Physical Characteristics */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm text-muted-foreground">Physical Characteristics</h4>
                      {analysisData.driversLicense.sex && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Sex</p>
                          <p className="text-sm">{analysisData.driversLicense.sex}</p>
                        </div>
                      )}
                      {analysisData.driversLicense.height && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Height</p>
                          <p className="text-sm">{analysisData.driversLicense.height}</p>
                        </div>
                      )}
                      {analysisData.driversLicense.eyeColor && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Eye Color</p>
                          <p className="text-sm">{analysisData.driversLicense.eyeColor}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  No driver's license information detected in this document
                </div>
              )}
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
                  {analysisData.content || 'No text content available'}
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