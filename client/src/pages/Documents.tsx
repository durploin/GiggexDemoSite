import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NursePortalLayout } from "@/components/layout/NursePortalLayout";
import { FileText } from "lucide-react";

export default function Documents() {
  return (
    <NursePortalLayout>
      <div className="container mx-auto max-w-7xl">
        <Card>
          <CardHeader className="space-y-1">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <CardTitle className="text-2xl">My Documents</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Your uploaded documents and credentials will appear here.
            </p>
          </CardContent>
        </Card>
      </div>
    </NursePortalLayout>
  );
}
