import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  Clock,
  FileCheck,
  FileWarning,
  Plus,
  RefreshCw,
  Upload,
} from "lucide-react";

type Credential = {
  id: number;
  categoryId: number;
  title: string;
  status: string;
  expirationDate: string | null;
  verificationStatus: string;
  documents: Array<{
    id: number;
    documentType: string;
    fileName: string;
    verificationStatus: string;
  }>;
};

type Category = {
  id: number;
  name: string;
  description: string | null;
  required: boolean;
};

export default function MyCredentialsPage() {
  const [selectedTab, setSelectedTab] = useState("overview");

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["/api/credential-categories"],
  });

  const { data: credentials = [] } = useQuery<Credential[]>({
    queryKey: ["/api/credentials"],
  });

  const totalRequired = categories.filter(cat => cat.required).length;
  const completedRequired = credentials.filter(cred => 
    cred.status === "active" && 
    categories.find(cat => cat.id === cred.categoryId)?.required
  ).length;

  const completionPercentage = totalRequired > 0 
    ? Math.round((completedRequired / totalRequired) * 100)
    : 0;

  return (
    <div className="container mx-auto py-6 space-y-8">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-semibold mb-2">My Credentials</h1>
          <p className="text-muted-foreground">
            Manage and track your professional credentials
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Credential
        </Button>
      </div>

      <Tabs defaultValue="overview" value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="expired">Expired</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Completion Status
                </CardTitle>
                <FileCheck className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Progress value={completionPercentage} />
                  <p className="text-xs text-muted-foreground">
                    {completedRequired} of {totalRequired} required credentials completed
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Pending Verification
                </CardTitle>
                <RefreshCw className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {credentials.filter(c => c.verificationStatus === "pending").length}
                </div>
                <p className="text-xs text-muted-foreground">
                  Documents awaiting verification
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Expiring Soon
                </CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {credentials.filter(c => {
                    if (!c.expirationDate) return false;
                    const expDate = new Date(c.expirationDate);
                    const thirtyDaysFromNow = new Date();
                    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
                    return expDate <= thirtyDaysFromNow;
                  }).length}
                </div>
                <p className="text-xs text-muted-foreground">
                  Credentials expiring in next 30 days
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            {categories.map(category => {
              const categoryCredentials = credentials.filter(
                c => c.categoryId === category.id
              );

              return (
                <Card key={category.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>{category.name}</CardTitle>
                        <CardDescription>{category.description}</CardDescription>
                      </div>
                      {category.required && (
                        <Badge variant="secondary">Required</Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    {categoryCredentials.length === 0 ? (
                      <Alert>
                        <FileWarning className="h-4 w-4" />
                        <AlertTitle>No credentials added</AlertTitle>
                        <AlertDescription>
                          Click the button below to add your first credential in this category.
                        </AlertDescription>
                      </Alert>
                    ) : (
                      <div className="space-y-4">
                        {categoryCredentials.map(credential => (
                          <div
                            key={credential.id}
                            className="flex items-center justify-between p-4 border rounded-lg"
                          >
                            <div>
                              <h3 className="font-medium">{credential.title}</h3>
                              <p className="text-sm text-muted-foreground">
                                {credential.documents.length} document(s) attached
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge
                                variant={
                                  credential.status === "active"
                                    ? "default"
                                    : credential.status === "expired"
                                    ? "destructive"
                                    : "secondary"
                                }
                              >
                                {credential.status}
                              </Badge>
                              <Button variant="ghost" size="icon">
                                <Upload className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="mt-4">
                      <Button variant="outline" className="w-full">
                        <Plus className="mr-2 h-4 w-4" />
                        Add {category.name}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="documents" className="space-y-4">
          {/* Documents tab content will go here */}
        </TabsContent>

        <TabsContent value="pending" className="space-y-4">
          {/* Pending tab content will go here */}
        </TabsContent>

        <TabsContent value="expired" className="space-y-4">
          {/* Expired tab content will go here */}
        </TabsContent>
      </Tabs>
    </div>
  );
}
