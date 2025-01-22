import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DocumentUploadForm from '@/components/DocumentUploadForm';
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface CredentialCategory {
  id: number;
  name: string;
  description: string;
  required: boolean;
  display_order: number;
}

export default function CredentialsPage() {
  const [activeTab, setActiveTab] = useState<string>('');

  const { data: categories, isLoading, error } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
    queryFn: async () => {
      const response = await fetch('/api/credential-categories');
      if (!response.ok) throw new Error('Failed to fetch credential categories');
      const data = await response.json();
      // Set initial active tab when data is loaded
      if (data.length > 0 && !activeTab) {
        setActiveTab(data[0].name.toLowerCase());
      }
      return data;
    }
  });

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 max-w-7xl">
        <h1 className="text-2xl font-bold mb-6">My Credentials</h1>
        <Skeleton className="h-12 w-full mb-4" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-6 max-w-7xl">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            Failed to load credential categories. Please try again later.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <h1 className="text-2xl font-bold mb-6">My Credentials</h1>

      {categories && categories.length > 0 ? (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 lg:grid-cols-4 gap-2">
            {categories.map((category) => (
              <TabsTrigger
                key={category.id}
                value={category.name.toLowerCase()}
                className="whitespace-normal text-sm h-auto py-2"
              >
                {category.name}
                {category.required && <span className="text-red-500 ml-1">*</span>}
              </TabsTrigger>
            ))}
          </TabsList>

          {categories.map((category) => (
            <TabsContent key={category.id} value={category.name.toLowerCase()}>
              <div className="grid gap-6">
                <DocumentUploadForm
                  documentType={{
                    id: category.id,
                    name: category.name,
                    allowedMimeTypes: ['.pdf', '.jpg', '.jpeg', '.png'],
                    maxFileSizeMb: 10
                  }}
                  categoryName={category.name}
                />
              </div>
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>No Categories Found</AlertTitle>
              <AlertDescription>
                No credential categories are currently available.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      )}
    </div>
  );
}