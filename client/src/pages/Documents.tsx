import { Card, CardContent } from "@/components/ui/card";
import { Stepper, Step } from "@/components/ui/stepper";
import { useQuery } from "@tanstack/react-query";
import { 
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronRight } from "lucide-react";
import { useState } from "react";

export default function Documents() {
  const { data: categories, isLoading } = useQuery({
    queryKey: ["/api/credential-categories"],
  });

  const [openSteps, setOpenSteps] = useState<number[]>([0]); // First step open by default

  const toggleStep = (index: number) => {
    setOpenSteps(current => 
      current.includes(index)
        ? current.filter(i => i !== index)
        : [...current, index]
    );
  };

  return (
    <div className="container mx-auto max-w-7xl">
      <Card>
        <CardContent className="pt-6">
          <Stepper>
            <Collapsible open={openSteps.includes(0)} onOpenChange={() => toggleStep(0)}>
              <CollapsibleTrigger className="w-full">
                <Step
                  title="License and Certifications"
                  description="Upload your current nursing license and certifications"
                  isActive={openSteps.includes(0)}
                  className="cursor-pointer hover:bg-accent/50 rounded-md transition-colors"
                >
                  <ChevronRight className={`h-4 w-4 transition-transform ${openSteps.includes(0) ? 'rotate-90' : ''}`} />
                </Step>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="ml-8 mt-2 space-y-2">
                  <Step 
                    title="RN License"
                    description="Active RN license from your state board"
                  />
                  <Step 
                    title="BLS/ACLS Certification"
                    description="Basic Life Support / Advanced Cardiac Life Support"
                  />
                </div>
              </CollapsibleContent>
            </Collapsible>

            <Collapsible open={openSteps.includes(1)} onOpenChange={() => toggleStep(1)}>
              <CollapsibleTrigger className="w-full">
                <Step
                  title="Education and Training"
                  description="Upload your educational credentials"
                  isActive={openSteps.includes(1)}
                  className="cursor-pointer hover:bg-accent/50 rounded-md transition-colors"
                >
                  <ChevronRight className={`h-4 w-4 transition-transform ${openSteps.includes(1) ? 'rotate-90' : ''}`} />
                </Step>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="ml-8 mt-2 space-y-2">
                  <Step
                    title="Nursing Degree"
                    description="BSN, ADN or relevant nursing degree"
                  />
                  <Step
                    title="Specialty Certifications"
                    description="Any specialty-specific certifications"
                  />
                </div>
              </CollapsibleContent>
            </Collapsible>

            <Collapsible open={openSteps.includes(2)} onOpenChange={() => toggleStep(2)}>
              <CollapsibleTrigger className="w-full">
                <Step
                  title="Employment History"
                  description="Upload your work experience documents"
                  isActive={openSteps.includes(2)}
                  className="cursor-pointer hover:bg-accent/50 rounded-md transition-colors"
                >
                  <ChevronRight className={`h-4 w-4 transition-transform ${openSteps.includes(2) ? 'rotate-90' : ''}`} />
                </Step>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="ml-8 mt-2">
                  {/* Employment history substeps will go here */}
                </div>
              </CollapsibleContent>
            </Collapsible>
          </Stepper>
        </CardContent>
      </Card>
    </div>
  );
}