import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import DocumentUploadForm from '@/components/DocumentUploadForm';
import DocumentViewer from '@/components/DocumentViewer';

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
  requiredMetadataFields: Record<string, any>;
  displayOrder: number;
}

const MyCredentialsPage: FC = () => {
  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  const { data: documentTypes = [] } = useQuery<DocumentType[]>({
    queryKey: ['/api/document-types'],
  });

  return (
    <div className="container mx-auto px-4 pt-3 pb-6">
      <Tabs defaultValue={categories[0]?.id.toString()} className="w-full">
        <TabsList className="w-full h-auto flex-wrap gap-3 justify-start bg-transparent p-0 mb-0">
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
                    <DocumentUploadForm documentType={docType} />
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