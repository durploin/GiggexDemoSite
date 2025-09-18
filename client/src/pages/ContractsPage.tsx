import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { FileText, Calendar, DollarSign, Clock } from 'lucide-react';

interface Contract {
  id: number;
  hospitalName: string;
  contractNumber: string;
  title: string;
  startDate: string;
  endDate: string | null;
  hourlyRate: string;
  hoursPerWeek: number;
  status: 'draft' | 'active' | 'completed' | 'terminated' | 'suspended';
  contractType: string;
  signedDate: string | null;
  createdAt: string;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'active': return 'bg-green-100 text-green-800';
    case 'completed': return 'bg-blue-100 text-blue-800';
    case 'draft': return 'bg-yellow-100 text-yellow-800';
    case 'terminated': return 'bg-red-100 text-red-800';
    case 'suspended': return 'bg-gray-100 text-gray-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};

export default function ContractsPage() {
  const { data: contracts, isLoading, error } = useQuery<Contract[]>({
    queryKey: ['/api/contracts']
  });

  if (isLoading) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardContent className="p-6">
            <div className="text-center text-red-600">
              Error loading contracts. Please try again later.
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-semibold">My Contracts</h1>
            <Button variant="outline">
              <FileText className="mr-2 h-4 w-4" />
              Download All
            </Button>
          </div>
          
          <div className="space-y-4">
            {contracts && contracts.length > 0 ? (
              contracts.map((contract) => (
                <Card key={contract.id} className="hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{contract.title}</CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                          {contract.hospitalName} • {contract.contractNumber}
                        </p>
                      </div>
                      <Badge className={getStatusColor(contract.status)}>
                        {contract.status.charAt(0).toUpperCase() + contract.status.slice(1)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="flex items-center space-x-2">
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">${contract.hourlyRate}/hr</p>
                          <p className="text-xs text-muted-foreground">Hourly Rate</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{contract.hoursPerWeek} hrs/week</p>
                          <p className="text-xs text-muted-foreground">Schedule</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">
                            {new Date(contract.startDate).toLocaleDateString()}
                          </p>
                          <p className="text-xs text-muted-foreground">Start Date</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">
                            {contract.endDate 
                              ? new Date(contract.endDate).toLocaleDateString()
                              : 'Ongoing'
                            }
                          </p>
                          <p className="text-xs text-muted-foreground">End Date</p>
                        </div>
                      </div>
                    </div>
                    {contract.signedDate && (
                      <div className="mt-3 text-xs text-muted-foreground">
                        Signed on {new Date(contract.signedDate).toLocaleDateString()}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            ) : (
              <div className="text-center py-8">
                <FileText className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No contracts found.</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Your contracts will appear here once they are created.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
