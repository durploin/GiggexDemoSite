import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FileText, Calendar, DollarSign, Clock, MapPin, Building2 } from 'lucide-react';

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

export default function ContractsPage() {
  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">My Contracts</h1>
          <p className="text-muted-foreground mt-1">Manage your healthcare assignments and contracts</p>
        </div>
        <Button variant="outline">
          <FileText className="mr-2 h-4 w-4" />
          Download All
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {fakeContracts.map((contract) => (
          <Card key={contract.id} className="hover:shadow-lg transition-all duration-200 border-l-4 border-l-primary/20">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start mb-2">
                <Badge className={getStatusColor(contract.status)}>
                  {contract.status.charAt(0).toUpperCase() + contract.status.slice(1)}
                </Badge>
                <span className="text-xs text-muted-foreground">{contract.contractNumber}</span>
              </div>
              <CardTitle className="text-lg leading-tight">{contract.title}</CardTitle>
              <div className="flex items-center text-sm text-muted-foreground mt-1">
                <Building2 className="h-4 w-4 mr-1" />
                {contract.hospitalName}
              </div>
              <div className="flex items-center text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 mr-1" />
                {contract.location}
              </div>
            </CardHeader>
            
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center space-x-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-lg font-semibold">${contract.hourlyRate}/hr</p>
                      <p className="text-xs text-muted-foreground">Hourly Rate</p>
                    </div>
                  </div>
                </div>
                
                <div>
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-lg font-semibold">{contract.hoursPerWeek}h</p>
                      <p className="text-xs text-muted-foreground">Per Week</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div className="text-sm">
                    <span className="font-medium">Start:</span> {new Date(contract.startDate).toLocaleDateString()}
                  </div>
                </div>
                
                {contract.endDate && (
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div className="text-sm">
                      <span className="font-medium">End:</span> {new Date(contract.endDate).toLocaleDateString()}
                    </div>
                  </div>
                )}
                
                {!contract.endDate && (
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div className="text-sm">
                      <span className="font-medium">Duration:</span> Ongoing
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-muted-foreground">{contract.contractType}</span>
                  <span className="text-lg font-bold text-primary">{formatCurrency(contract.totalValue)}</span>
                </div>
                <p className="text-xs text-muted-foreground">Total Contract Value</p>
              </div>

              {contract.signedDate && (
                <div className="text-xs text-muted-foreground">
                  Signed on {new Date(contract.signedDate).toLocaleDateString()}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
