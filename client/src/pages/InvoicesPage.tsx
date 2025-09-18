import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { Receipt, Calendar, DollarSign, Clock, MapPin } from 'lucide-react';

interface Invoice {
  id: number;
  contractNumber: string;
  hospitalName: string;
  invoiceNumber: string;
  amount: string;
  hoursWorked: string;
  dateFrom: string;
  dateTo: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  issuedDate: string;
  dueDate: string;
  paidDate: string | null;
  notes: string | null;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'paid': return 'bg-green-100 text-green-800';
    case 'sent': return 'bg-blue-100 text-blue-800';
    case 'draft': return 'bg-yellow-100 text-yellow-800';
    case 'overdue': return 'bg-red-100 text-red-800';
    case 'cancelled': return 'bg-gray-100 text-gray-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'paid': return '✓';
    case 'sent': return '→';
    case 'draft': return '📝';
    case 'overdue': return '⚠️';
    case 'cancelled': return '✖';
    default: return '○';
  }
};

export default function InvoicesPage() {
  const { data: invoices, isLoading, error } = useQuery<Invoice[]>({
    queryKey: ['/api/invoices']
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
              Error loading invoices. Please try again later.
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
            <h1 className="text-2xl font-semibold">My Invoices</h1>
            <Button variant="outline">
              <Receipt className="mr-2 h-4 w-4" />
              Download All
            </Button>
          </div>
          
          <div className="space-y-4">
            {invoices && invoices.length > 0 ? (
              invoices.map((invoice) => (
                <Card key={invoice.id} className="hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <span>{getStatusIcon(invoice.status)}</span>
                          {invoice.invoiceNumber}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {invoice.hospitalName} • {invoice.contractNumber}
                        </p>
                      </div>
                      <Badge className={getStatusColor(invoice.status)}>
                        {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="flex items-center space-x-2">
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">${invoice.amount}</p>
                          <p className="text-xs text-muted-foreground">Amount</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{invoice.hoursWorked} hrs</p>
                          <p className="text-xs text-muted-foreground">Hours Worked</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">
                            {new Date(invoice.dateFrom).toLocaleDateString()} - {new Date(invoice.dateTo).toLocaleDateString()}
                          </p>
                          <p className="text-xs text-muted-foreground">Period</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">
                            {new Date(invoice.dueDate).toLocaleDateString()}
                          </p>
                          <p className="text-xs text-muted-foreground">Due Date</p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex justify-between items-center text-xs text-muted-foreground">
                      <span>Issued: {new Date(invoice.issuedDate).toLocaleDateString()}</span>
                      {invoice.paidDate && (
                        <span className="text-green-600 font-medium">
                          Paid: {new Date(invoice.paidDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    {invoice.notes && (
                      <div className="mt-2 text-xs text-muted-foreground bg-gray-50 p-2 rounded">
                        <strong>Notes:</strong> {invoice.notes}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            ) : (
              <div className="text-center py-8">
                <Receipt className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No invoices found.</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Your invoices will appear here once they are created.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
