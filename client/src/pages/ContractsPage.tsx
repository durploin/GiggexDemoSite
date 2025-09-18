import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FileText, Calendar, DollarSign, Clock, MapPin, Building2 } from 'lucide-react';
import { useState, useEffect } from 'react';

interface Contract {
  id: number;
  hospitalName: string;
  contractNumber: string;
  title: string;
  location: string;
  startDate: string;
  endDate: string | null;
  hourlyRate: number;
  hoursPerWeek: number;
  status: 'active' | 'completed' | 'draft' | 'terminated';
  contractType: string;
  signedDate: string | null;
  totalValue: number;
}

const fakeContracts: Contract[] = [
  {
    id: 1,
    hospitalName: "St. Mary's Medical Center",
    contractNumber: "CNT-2024-001",
    title: "ICU Registered Nurse - Night Shift",
    location: "San Francisco, CA",
    startDate: "2024-01-15",
    endDate: "2024-07-15",
    hourlyRate: 68,
    hoursPerWeek: 36,
    status: "active",
    contractType: "Travel Assignment",
    signedDate: "2024-01-10",
    totalValue: 67392
  },
  {
    id: 2,
    hospitalName: "General Hospital Austin",
    contractNumber: "CNT-2024-002",
    title: "Emergency Department RN",
    location: "Austin, TX",
    startDate: "2024-03-01",
    endDate: "2024-08-30",
    hourlyRate: 58,
    hoursPerWeek: 40,
    status: "active",
    contractType: "Travel Assignment",
    signedDate: "2024-02-25",
    totalValue: 60320
  },
  {
    id: 3,
    hospitalName: "Cedar-Sinai Medical Center",
    contractNumber: "CNT-2023-098",
    title: "OR Nurse - Cardiac Surgery",
    location: "Los Angeles, CA",
    startDate: "2023-11-01",
    endDate: "2024-02-28",
    hourlyRate: 72,
    hoursPerWeek: 32,
    status: "completed",
    contractType: "Specialty Assignment",
    signedDate: "2023-10-28",
    totalValue: 36864
  },
  {
    id: 4,
    hospitalName: "Houston Methodist Hospital",
    contractNumber: "CNT-2024-003",
    title: "Pediatric ICU Nurse",
    location: "Houston, TX",
    startDate: "2024-02-15",
    endDate: "2024-09-15",
    hourlyRate: 65,
    hoursPerWeek: 36,
    status: "active",
    contractType: "Travel Assignment",
    signedDate: "2024-02-10",
    totalValue: 67080
  },
  {
    id: 5,
    hospitalName: "Miami General Hospital",
    contractNumber: "CNT-2024-004",
    title: "Med-Surg Registered Nurse",
    location: "Miami, FL",
    startDate: "2024-04-01",
    endDate: "2024-10-01",
    hourlyRate: 55,
    hoursPerWeek: 40,
    status: "active",
    contractType: "Travel Assignment",
    signedDate: "2024-03-28",
    totalValue: 57200
  },
  {
    id: 6,
    hospitalName: "Seattle Children's Hospital",
    contractNumber: "CNT-2024-005",
    title: "Pediatric Oncology RN",
    location: "Seattle, WA",
    startDate: "2024-05-01",
    endDate: null,
    hourlyRate: 70,
    hoursPerWeek: 36,
    status: "draft",
    contractType: "Permanent Placement",
    signedDate: null,
    totalValue: 131040
  },
  {
    id: 7,
    hospitalName: "Phoenix Medical Center",
    contractNumber: "CNT-2023-089",
    title: "Labor & Delivery Nurse",
    location: "Phoenix, AZ",
    startDate: "2023-09-15",
    endDate: "2024-01-15",
    hourlyRate: 62,
    hoursPerWeek: 36,
    status: "completed",
    contractType: "Travel Assignment",
    signedDate: "2023-09-10",
    totalValue: 40176
  },
  {
    id: 8,
    hospitalName: "Denver Health Medical Center",
    contractNumber: "CNT-2024-006",
    title: "Critical Care Transport RN",
    location: "Denver, CO",
    startDate: "2024-06-01",
    endDate: "2024-12-01",
    hourlyRate: 66,
    hoursPerWeek: 40,
    status: "active",
    contractType: "Specialty Assignment",
    signedDate: "2024-05-28",
    totalValue: 68640
  },
  {
    id: 9,
    hospitalName: "Boston Medical Center",
    contractNumber: "CNT-2024-007",
    title: "Emergency Department RN - Trauma",
    location: "Boston, MA",
    startDate: "2024-07-01",
    endDate: "2025-01-01",
    hourlyRate: 74,
    hoursPerWeek: 36,
    status: "active",
    contractType: "Travel Assignment",
    signedDate: "2024-06-25",
    totalValue: 68784
  },
  {
    id: 10,
    hospitalName: "Atlanta Medical Center",
    contractNumber: "CNT-2024-008",
    title: "Telemetry Unit RN",
    location: "Atlanta, GA",
    startDate: "2024-08-01",
    endDate: "2025-02-01",
    hourlyRate: 59,
    hoursPerWeek: 36,
    status: "active",
    contractType: "Travel Assignment",
    signedDate: "2024-07-28",
    totalValue: 54792
  },
  {
    id: 11,
    hospitalName: "Tampa General Hospital",
    contractNumber: "CNT-2023-076",
    title: "Surgical Services RN",
    location: "Tampa, FL",
    startDate: "2023-08-01",
    endDate: "2023-12-01",
    hourlyRate: 57,
    hoursPerWeek: 40,
    status: "completed",
    contractType: "Travel Assignment",
    signedDate: "2023-07-25",
    totalValue: 39520
  },
  {
    id: 12,
    hospitalName: "Nashville Medical Center",
    contractNumber: "CNT-2024-009",
    title: "Cardiac Catheterization RN",
    location: "Nashville, TN",
    startDate: "2024-09-01",
    endDate: "2025-03-01",
    hourlyRate: 69,
    hoursPerWeek: 32,
    status: "active",
    contractType: "Specialty Assignment",
    signedDate: "2024-08-28",
    totalValue: 57408
  }
];

const getStatusColor = (status: string) => {
  switch (status) {
    case 'active': return 'bg-green-100 text-green-800 border-green-200';
    case 'completed': return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'draft': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'terminated': return 'bg-red-100 text-red-800 border-red-200';
    default: return 'bg-gray-100 text-gray-800 border-gray-200';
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

interface ContractCardProps {
  contract: Contract;
  expandAll: boolean;
}

function ContractCard({ contract, expandAll }: ContractCardProps) {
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
              <h3 className="text-sm font-medium">{contract.title}</h3>
              <span className="text-sm font-medium text-primary">
                ${contract.hourlyRate}/hr
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-xs text-muted-foreground">{contract.hospitalName}</p>
              <Badge className={getStatusColor(contract.status)}>
                {contract.status.charAt(0).toUpperCase() + contract.status.slice(1)}
              </Badge>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="px-2.5 py-0.5 text-xs rounded-full bg-blue-50 text-blue-600">
              {contract.contractType}
            </span>
            <span className="px-2.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
              {contract.contractNumber}
            </span>
          </div>
        </div>

        {isExpanded && (
          <div className="pt-4">
            <div className="space-y-3">
              <div className="grid gap-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>{contract.hospitalName}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{contract.location}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <DollarSign className="h-3.5 w-3.5" />
                  <span>${contract.hourlyRate}/hr × {contract.hoursPerWeek}h/week</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{contract.hoursPerWeek} hours per week</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Start: {new Date(contract.startDate).toLocaleDateString()}</span>
                </div>
                {contract.endDate && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>End: {new Date(contract.endDate).toLocaleDateString()}</span>
                  </div>
                )}
                {!contract.endDate && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Duration: Ongoing</span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-muted-foreground">Total Contract Value</span>
                  <span className="text-lg font-bold text-primary">{formatCurrency(contract.totalValue)}</span>
                </div>
                {contract.signedDate && (
                  <div className="text-xs text-muted-foreground mt-1">
                    Signed on {new Date(contract.signedDate).toLocaleDateString()}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ContractsPage() {
  const [expandAll, setExpandAll] = useState(false);
  
  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">My Contracts</h1>
          <p className="text-muted-foreground mt-1">Manage your healthcare assignments and contracts</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline"
            onClick={() => setExpandAll(!expandAll)}
          >
            {expandAll ? 'Collapse All' : 'Expand All'}
          </Button>
          <Button variant="outline">
            <FileText className="mr-2 h-4 w-4" />
            Download All
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {fakeContracts.map((contract) => (
          <ContractCard 
            key={contract.id} 
            contract={contract} 
            expandAll={expandAll}
          />
        ))}
      </div>
    </div>
  );
}
