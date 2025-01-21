import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface CredentialCategory {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
  displayOrder: number;
}

const MyCredentialsPage: FC = () => {
  const { data: categories = [] } = useQuery<CredentialCategory[]>({
    queryKey: ['/api/credential-categories'],
  });

  return (
    <div className="container mx-auto p-6">
      <Tabs defaultValue={categories[0]?.id.toString()} className="w-full">
        <TabsList className="w-full justify-start">
          {categories.map((category) => (
            <TabsTrigger
              key={category.id}
              value={category.id.toString()}
              className="flex-1"
            >
              {category.name}
            </TabsTrigger>
          ))}
        </TabsList>

        {categories.map((category) => (
          <TabsContent 
            key={category.id} 
            value={category.id.toString()}
            className="mt-6"
          >
            {/* Content for each tab will be implemented next */}
            <div className="p-4 rounded-lg border">
              <h3 className="text-lg font-medium mb-2">{category.name}</h3>
              {category.description && (
                <p className="text-muted-foreground">{category.description}</p>
              )}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export default MyCredentialsPage;