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
            <Step
              title="License and Certifications"
              description="Upload your current nursing license and certifications"
              isActive={true}
            >
              <Step 
                title="RN License"
                description="Active RN license from your state board"
              />
              <Step 
                title="BLS/ACLS Certification"
                description="Basic Life Support / Advanced Cardiac Life Support"
              />
            </Step>
            <Step
              title="Education and Training"
              description="Upload your educational credentials"
            >
              <Step
                title="Nursing Degree"
                description="BSN, ADN or relevant nursing degree"
              />
              <Step
                title="Specialty Certifications"
                description="Any specialty-specific certifications"
              />
            </Step>
            <Step
              title="Employment History"
              description="Upload your work experience documents"
            />
          </Stepper>
        </CardContent>
      </Card>
    </div>
  );
}