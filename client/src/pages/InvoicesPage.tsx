import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Receipt, Calendar, DollarSign, Clock, MapPin, Building2, FileText } from 'lucide-react';
import { useState, useEffect } from 'react';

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

interface InvoiceCardProps {
  invoice: Invoice;
  expandAll: boolean;
}

function InvoiceCard({ invoice, expandAll }: InvoiceCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    setIsExpanded(expandAll);
  }, [expandAll]);

  const toggleCard = (e: React.MouseEvent) => {
    if (!(e.target instanceof HTMLButtonElement)) {
      setIsExpanded(!isExpanded);
    }
  };

  return (
    <div
      className="border rounded-lg hover:border-primary/50 transition-colors cursor-pointer"
      onClick={toggleCard}
    >
      <div className="px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium">{invoice.period} Invoice</h3>
              <span className="text-sm font-medium text-primary">
                {formatCurrency(invoice.amount)}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-xs text-muted-foreground">{invoice.hospitalName}</p>
              <Badge className={getStatusColor(invoice.status)}>
                <span className="mr-1">{getStatusIcon(invoice.status)}</span>
                {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
              </Badge>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="px-2.5 py-0.5 text-xs rounded-full bg-blue-50 text-blue-600">
              {invoice.invoiceNumber}
            </span>
            <span className="px-2.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
              {invoice.contractNumber}
            </span>
          </div>
        </div>

        {isExpanded && (
          <div className="pt-4">
            <div className="space-y-3">
              <div className="grid gap-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>{invoice.hospitalName}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{invoice.location}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{invoice.hoursWorked} hours worked</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <DollarSign className="h-3.5 w-3.5" />
                  <span>${invoice.hourlyRate}/hr</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Period: {new Date(invoice.dateFrom).toLocaleDateString()} - {new Date(invoice.dateTo).toLocaleDateString()}</span>
                </div>
                <div className="text-xs text-muted-foreground ml-5">
                  {calculateDaysRange(invoice.dateFrom, invoice.dateTo)} days
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Issued: {new Date(invoice.issuedDate).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Due: {new Date(invoice.dueDate).toLocaleDateString()}</span>
                </div>
                {invoice.paidDate && (
                  <div className="flex items-center gap-2 text-xs text-green-600">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Paid: {new Date(invoice.paidDate).toLocaleDateString()}</span>
                  </div>
                )}
              </div>

              {invoice.notes && (
                <div className="bg-gray-50 border rounded-lg p-2">
                  <div className="text-xs text-muted-foreground">
                    <span className="font-medium">Notes:</span> {invoice.notes}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-muted-foreground">Total Amount</span>
                  <span className="text-lg font-bold text-primary">{formatCurrency(invoice.amount)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function InvoicesPage() {
  const [expandAll, setExpandAll] = useState(false);
  
  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">My Invoices</h1>
          <p className="text-muted-foreground mt-1">Track your billing and payment history</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline"
            onClick={() => setExpandAll(!expandAll)}
          >
            {expandAll ? 'Collapse All' : 'Expand All'}
          </Button>
          <Button variant="outline">
            <Receipt className="mr-2 h-4 w-4" />
            Download All
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {fakeInvoices.map((invoice) => (
          <InvoiceCard 
            key={invoice.id} 
            invoice={invoice} 
            expandAll={expandAll}
          />
        ))}
      </div>
    </div>
  );
}
