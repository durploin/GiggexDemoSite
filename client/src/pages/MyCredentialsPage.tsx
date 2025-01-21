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
        <TabsList className="w-full h-auto flex-wrap gap-3 justify-start bg-transparent p-0">
          {categories.map((category) => (
            <TabsTrigger
              key={category.id}
              value={category.id.toString()}
              className={cn(
                "border-2 rounded-md",
                "px-4 py-2",
                "hover:bg-accent hover:text-accent-foreground",
                "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary",
                "data-[state=active]:shadow-sm",
                "transition-colors",
                "whitespace-nowrap"
              )}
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