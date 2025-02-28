import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";

interface HospitalModalProps {
  hospitalId: number;
  isOpen: boolean;
  onClose: () => void;
}

interface Hospital {
  id: number;
  name: string;
  description: string;
  rating?: {
    average: number;
    total: number;
  };
  reviews?: {
    id: number;
    comment: string;
    rating: number;
    createdAt: string;
    providerRole?: string;
  }[];
}

export default function HospitalModal({ hospitalId, isOpen, onClose }: HospitalModalProps) {
  const { data: hospital } = useQuery<Hospital>({
    queryKey: [`/api/hospitals/${hospitalId}/details`],
    enabled: isOpen && !!hospitalId,
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{hospital?.name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <div>
            <h3>About</h3>
            <p className="text-muted-foreground">
              No description available.
            </p>
          </div>

          <div>
            <h3>Reviews</h3>
            <p className="text-muted-foreground">No reviews yet</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}