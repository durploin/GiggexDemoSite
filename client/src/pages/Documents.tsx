import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery } from "@tanstack/react-query";

export default function Documents() {
  const { data: categories, isLoading } = useQuery({
    queryKey: ["/api/credential-categories"],
  });

  return (
    <div className="container mx-auto max-w-7xl">
      <Card>
        <CardContent className="pt-6">
          <Stepper>
            {categories?.map((category) => (
              <Step
                key={category.id}
                title={category.name}
                description={category.description}
                isActive={category.required}
              />
            ))}
          </Stepper>
        </CardContent>
      </Card>
    </div>
  );
}