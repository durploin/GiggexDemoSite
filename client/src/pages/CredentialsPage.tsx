import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DocumentUploadForm from '@/components/DocumentUploadForm';

interface CredentialCategory {
  id: number;
  name: string;
  description: string;
  required: boolean;
}

export default function CredentialsPage() {
  const [activeTab, setActiveTab] = useState('personal');

  const { data: categories } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
    queryFn: async () => {
      const response = await fetch('/api/credential-categories');
      if (!response.ok) throw new Error('Failed to fetch credential categories');
      return response.json();
    }
  });

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <h1 className="text-2xl font-bold mb-6">My Credentials</h1>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 lg:grid-cols-7">
          <TabsTrigger value="personal">Personal Information</TabsTrigger>
          <TabsTrigger value="education">Education History</TabsTrigger>
          <TabsTrigger value="employment">Employment History</TabsTrigger>
          <TabsTrigger value="certifications">Certifications</TabsTrigger>
          <TabsTrigger value="licenses">Licenses</TabsTrigger>
          <TabsTrigger value="cme">Continuing Medical Education</TabsTrigger>
          <TabsTrigger value="insurance">Insurance</TabsTrigger>
        </TabsList>

        {categories?.map((category) => (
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
    </div>
  );
}