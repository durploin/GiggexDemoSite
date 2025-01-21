import { FC } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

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
    <div className="container mx-auto px-4 py-6">
      <Tabs defaultValue={categories[0]?.id.toString()} className="w-full">
        <div className="border-b">
          <TabsList className="w-full h-auto flex-wrap gap-2 justify-start overflow-x-auto pb-1">
            {categories.map((category) => (
              <TabsTrigger
                key={category.id}
                value={category.id.toString()}
                className={cn(
                  "whitespace-nowrap px-3 py-1.5",
                  "data-[state=active]:shadow-none",
                  "sm:px-6",
                  "focus-visible:ring-1 focus-visible:ring-offset-1"
                )}
              >
                {category.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {categories.map((category) => (
          <TabsContent 
            key={category.id} 
            value={category.id.toString()}
            className="mt-6"
          >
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