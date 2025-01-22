import { FC, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import DocumentUploadForm from '@/components/DocumentUploadForm';
import DocumentViewer from '@/components/DocumentViewer';
import DocumentContent from '@/components/DocumentContent';
import { Button } from '@/components/ui/button';
import { Upload } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

interface DocumentType {
  id: number;
  name: string;
  code: string;
  categoryId: number;
  allowedMimeTypes: string[];
  maxFileSizeMb: number;
  requiresExpiration: boolean;
  requiresRenewal: boolean;
  requiredMetadataFields: Record<string, any>;
  displayOrder: number;
}

const MyCredentialsPage: FC = () => {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [lastUploadedDocumentId, setLastUploadedDocumentId] = useState<string | null>(null);

  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const { data: documentTypes = [] } = useQuery<DocumentType[]>({
    queryKey: ['/api/document-types'],
  });

  const handleUploadSuccess = (documentId: string) => {
    setLastUploadedDocumentId(documentId);
    setIsUploadDialogOpen(false);
  };

  return (
    <div className="container mx-auto px-4 pt-3 pb-6">
      <Tabs defaultValue="personal-info" className="w-full">
        <TabsList className="w-full h-auto flex-wrap gap-3 justify-start bg-transparent p-0 mb-0">
          <TabsTrigger
            value="personal-info"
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
            Personal Information
          </TabsTrigger>
          {categories.map((category) => (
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

        <TabsContent value="personal-info" className="mt-6">
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">Personal Documents</h2>
              <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Driver's License
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle className="text-sm">Upload Driver's License</DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground -mt-1">
                      Please upload a clear image of your driver's license
                    </DialogDescription>
                  </DialogHeader>
                  <DocumentUploadForm 
                    documentType={{
                      id: 999,
                      name: "Driver's License",
                      code: "DRIVERS_LICENSE",
                      categoryId: 0,
                      allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
                      maxFileSizeMb: 10,
                      requiresExpiration: false,
                      requiresRenewal: false,
                      requiredMetadataFields: {},
                      displayOrder: 0
                    }}
                    categoryName="personal"
                    onUploadSuccess={handleUploadSuccess}
                  />
                </DialogContent>
              </Dialog>
            </div>

            {lastUploadedDocumentId && (
              <DocumentContent documentId={lastUploadedDocumentId} autoScroll={true} />
            )}

            <DocumentViewer documentTypeId={999} />
          </div>
        </TabsContent>

        {categories.map((category) => {
          const categoryDocTypes = documentTypes.filter(dt => dt.categoryId === category.id);

          return (
            <TabsContent 
              key={category.id} 
              value={category.id.toString()}
              className="mt-6 space-y-6"
            >
              {category.description && (
                <p className="text-muted-foreground text-sm mb-6">{category.description}</p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {categoryDocTypes.map(docType => (
                  <div key={docType.id} className="space-y-6">
                    <DocumentUploadForm 
                      documentType={docType} 
                      categoryName={category.name}
                      onUploadSuccess={(docId) => setLastUploadedDocumentId(docId)}
                    />
                    <DocumentViewer documentTypeId={docType.id} />
                  </div>
                ))}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;