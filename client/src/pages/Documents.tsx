import { Card, CardContent } from "@/components/ui/card";
import { NursePortalLayout } from "@/components/layout/NursePortalLayout";

export default function Documents() {
  return (
    <NursePortalLayout>
      <div className="container mx-auto max-w-7xl">
        <Card>
          <CardContent className="pt-6">
            {/* Content will be added here */}
          </CardContent>
        </Card>
      </div>
    </NursePortalLayout>
  );
}