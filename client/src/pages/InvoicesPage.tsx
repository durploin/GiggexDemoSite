import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Receipt, Calendar, DollarSign, Clock, MapPin, Building2, FileText } from 'lucide-react';

interface Invoice {
  id: number;
  invoiceNumber: string;
  contractNumber: string;
  hospitalName: string;
  location: string;
  amount: number;
  hoursWorked: number;
  hourlyRate: number;
  dateFrom: string;
  dateTo: string;
  status: 'paid' | 'sent' | 'draft' | 'overdue' | 'processing';
  issuedDate: string;
  dueDate: string;
  paidDate: string | null;
  period: string;
  notes?: string;
}

const fakeInvoices: Invoice[] = [
  {
    id: 1,
    invoiceNumber: "INV-2024-001",
    contractNumber: "CNT-2024-001",
    hospitalName: "St. Mary's Medical Center",
    location: "San Francisco, CA",
    amount: 9792,
    hoursWorked: 144,
    hourlyRate: 68,
    dateFrom: "2024-01-15",
    dateTo: "2024-01-31",
    status: "paid",
    issuedDate: "2024-02-01",
    dueDate: "2024-02-15",
    paidDate: "2024-02-12",
    period: "Bi-weekly",
    notes: "Night shift differential included"
  },
  {
    id: 2,
    invoiceNumber: "INV-2024-002",
    contractNumber: "CNT-2024-002",
    hospitalName: "General Hospital Austin",
    location: "Austin, TX",
    amount: 9280,
    hoursWorked: 160,
    hourlyRate: 58,
    dateFrom: "2024-03-01",
    dateTo: "2024-03-15",
    status: "paid",
    issuedDate: "2024-03-16",
    dueDate: "2024-03-30",
    paidDate: "2024-03-28",
    period: "Bi-weekly"
  },
  {
    id: 3,
    invoiceNumber: "INV-2024-003",
    contractNumber: "CNT-2023-098",
    hospitalName: "Cedar-Sinai Medical Center",
    location: "Los Angeles, CA",
    amount: 9216,
    hoursWorked: 128,
    hourlyRate: 72,
    dateFrom: "2024-01-01",
    dateTo: "2024-01-15",
    status: "paid",
    issuedDate: "2024-01-16",
    dueDate: "2024-01-30",
    paidDate: "2024-01-29",
    period: "Bi-weekly",
    notes: "OR specialty premium applied"
  },
  {
    id: 4,
    invoiceNumber: "INV-2024-004",
    contractNumber: "CNT-2024-003",
    hospitalName: "Houston Methodist Hospital",
    location: "Houston, TX",
    amount: 9360,
    hoursWorked: 144,
    hourlyRate: 65,
    dateFrom: "2024-02-15",
    dateTo: "2024-02-29",
    status: "sent",
    issuedDate: "2024-03-01",
    dueDate: "2024-03-15",
    paidDate: null,
    period: "Bi-weekly"
  },
  {
    id: 5,
    invoiceNumber: "INV-2024-005",
    contractNumber: "CNT-2024-004",
    hospitalName: "Miami General Hospital",
    location: "Miami, FL",
    amount: 8800,
    hoursWorked: 160,
    hourlyRate: 55,
    dateFrom: "2024-04-01",
    dateTo: "2024-04-15",
    status: "processing",
    issuedDate: "2024-04-16",
    dueDate: "2024-04-30",
    paidDate: null,
    period: "Bi-weekly"
  },
  {
    id: 6,
    invoiceNumber: "INV-2024-006",
    contractNumber: "CNT-2024-005",
    hospitalName: "Seattle Children's Hospital",
    location: "Seattle, WA",
    amount: 10080,
    hoursWorked: 144,
    hourlyRate: 70,
    dateFrom: "2024-05-01",
    dateTo: "2024-05-15",
    status: "sent",
    issuedDate: "2024-05-16",
    dueDate: "2024-05-30",
    paidDate: null,
    period: "Bi-weekly",
    notes: "Pediatric oncology certification bonus"
  },
  {
    id: 7,
    invoiceNumber: "INV-2024-007",
    contractNumber: "CNT-2024-006",
    hospitalName: "Denver Health Medical Center",
    location: "Denver, CO",
    amount: 10560,
    hoursWorked: 160,
    hourlyRate: 66,
    dateFrom: "2024-06-01",
    dateTo: "2024-06-15",
    status: "paid",
    issuedDate: "2024-06-16",
    dueDate: "2024-06-30",
    paidDate: "2024-06-28",
    period: "Bi-weekly"
  },
  {
    id: 8,
    invoiceNumber: "INV-2024-008",
    contractNumber: "CNT-2024-007",
    hospitalName: "Boston Medical Center",
    location: "Boston, MA",
    amount: 10656,
    hoursWorked: 144,
    hourlyRate: 74,
    dateFrom: "2024-07-01",
    dateTo: "2024-07-15",
    status: "paid",
    issuedDate: "2024-07-16",
    dueDate: "2024-07-30",
    paidDate: "2024-07-27",
    period: "Bi-weekly",
    notes: "Trauma certification premium"
  },
  {
    id: 9,
    invoiceNumber: "INV-2024-009",
    contractNumber: "CNT-2024-008",
    hospitalName: "Atlanta Medical Center",
    location: "Atlanta, GA",
    amount: 8496,
    hoursWorked: 144,
    hourlyRate: 59,
    dateFrom: "2024-08-01",
    dateTo: "2024-08-15",
    status: "overdue",
    issuedDate: "2024-08-16",
    dueDate: "2024-08-30",
    paidDate: null,
    period: "Bi-weekly"
  },
  {
    id: 10,
    invoiceNumber: "INV-2024-010",
    contractNumber: "CNT-2024-009",
    hospitalName: "Nashville Medical Center",
    location: "Nashville, TN",
    amount: 8832,
    hoursWorked: 128,
    hourlyRate: 69,
    dateFrom: "2024-09-01",
    dateTo: "2024-09-15",
    status: "sent",
    issuedDate: "2024-09-16",
    dueDate: "2024-09-30",
    paidDate: null,
    period: "Bi-weekly",
    notes: "Cardiac cath lab specialty rate"
  },
  {
    id: 11,
    invoiceNumber: "INV-2024-011",
    contractNumber: "CNT-2023-076",
    hospitalName: "Tampa General Hospital",
    location: "Tampa, FL",
    amount: 9120,
    hoursWorked: 160,
    hourlyRate: 57,
    dateFrom: "2023-11-01",
    dateTo: "2023-11-15",
    status: "paid",
    issuedDate: "2023-11-16",
    dueDate: "2023-11-30",
    paidDate: "2023-11-29",
    period: "Bi-weekly"
  },
  {
    id: 12,
    invoiceNumber: "INV-2024-012",
    contractNumber: "CNT-2023-089",
    hospitalName: "Phoenix Medical Center",
    location: "Phoenix, AZ",
    amount: 8928,
    hoursWorked: 144,
    hourlyRate: 62,
    dateFrom: "2023-12-01",
    dateTo: "2023-12-15",
    status: "paid",
    issuedDate: "2023-12-16",
    dueDate: "2023-12-30",
    paidDate: "2023-12-28",
    period: "Bi-weekly",
    notes: "L&D weekend premium included"
  },
  {
    id: 13,
    invoiceNumber: "INV-2024-013",
    contractNumber: "CNT-2024-001",
    hospitalName: "St. Mary's Medical Center",
    location: "San Francisco, CA",
    amount: 9792,
    hoursWorked: 144,
    hourlyRate: 68,
    dateFrom: "2024-02-01",
    dateTo: "2024-02-15",
    status: "draft",
    issuedDate: "2024-02-16",
    dueDate: "2024-03-01",
    paidDate: null,
    period: "Bi-weekly"
  }
];

const getStatusColor = (status: string) => {
  switch (status) {
    case 'paid': return 'bg-green-100 text-green-800 border-green-200';
    case 'sent': return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'processing': return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'draft': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'overdue': return 'bg-red-100 text-red-800 border-red-200';
    default: return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'paid': return '✓';
    case 'sent': return '→';
    case 'processing': return '⏳';
    case 'draft': return '📝';
    case 'overdue': return '⚠️';
    default: return '○';
  }
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

const calculateDaysRange = (dateFrom: string, dateTo: string) => {
  const start = new Date(dateFrom);
  const end = new Date(dateTo);
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays + 1;
};

export default function InvoicesPage() {
  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">My Invoices</h1>
          <p className="text-muted-foreground mt-1">Track your billing and payment history</p>
        </div>
        <Button variant="outline">
          <Receipt className="mr-2 h-4 w-4" />
          Download All
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {fakeInvoices.map((invoice) => (
          <Card key={invoice.id} className="hover:shadow-lg transition-all duration-200 border-l-4 border-l-primary/20">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start mb-2">
                <Badge className={getStatusColor(invoice.status)}>
                  <span className="mr-1">{getStatusIcon(invoice.status)}</span>
                  {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                </Badge>
                <span className="text-xs text-muted-foreground">{invoice.invoiceNumber}</span>
              </div>
              <CardTitle className="text-lg leading-tight flex items-center gap-2">
                <FileText className="h-5 w-5" />
                {invoice.period} Invoice
              </CardTitle>
              <div className="flex items-center text-sm text-muted-foreground mt-1">
                <Building2 className="h-4 w-4 mr-1" />
                {invoice.hospitalName}
              </div>
              <div className="flex items-center text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 mr-1" />
                {invoice.location}
              </div>
              <div className="text-xs text-muted-foreground">
                Contract: {invoice.contractNumber}
              </div>
            </CardHeader>
            
            <CardContent className="space-y-4">
              <div className="text-center bg-primary/5 rounded-lg p-3">
                <div className="text-2xl font-bold text-primary">{formatCurrency(invoice.amount)}</div>
                <div className="text-sm text-muted-foreground">Total Amount</div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-lg font-semibold">{invoice.hoursWorked}h</p>
                      <p className="text-xs text-muted-foreground">Hours Worked</p>
                    </div>
                  </div>
                </div>
                
                <div>
                  <div className="flex items-center space-x-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-lg font-semibold">${invoice.hourlyRate}/hr</p>
                      <p className="text-xs text-muted-foreground">Rate</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div className="text-sm">
                    <span className="font-medium">Period:</span> {new Date(invoice.dateFrom).toLocaleDateString()} - {new Date(invoice.dateTo).toLocaleDateString()}
                  </div>
                </div>
                
                <div className="text-xs text-muted-foreground ml-6">
                  {calculateDaysRange(invoice.dateFrom, invoice.dateTo)} days
                </div>

                <div className="flex items-center space-x-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div className="text-sm">
                    <span className="font-medium">Due:</span> {new Date(invoice.dueDate).toLocaleDateString()}
                  </div>
                </div>
              </div>

              {invoice.paidDate && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-2">
                  <div className="text-sm text-green-800">
                    <span className="font-medium">✓ Paid:</span> {new Date(invoice.paidDate).toLocaleDateString()}
                  </div>
                </div>
              )}

              {invoice.notes && (
                <div className="bg-gray-50 border rounded-lg p-2">
                  <div className="text-xs text-muted-foreground">
                    <span className="font-medium">Notes:</span> {invoice.notes}
                  </div>
                </div>
              )}

              <div className="text-xs text-muted-foreground pt-2 border-t">
                Issued: {new Date(invoice.issuedDate).toLocaleDateString()}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
