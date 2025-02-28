import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Star, StarHalf } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface HospitalModalProps {
  hospitalId: number;
  isOpen: boolean;
  onClose: () => void;
}

const StarRating = ({ rating }: { rating: number }) => {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

  return (
    <div className="flex items-center gap-0.5">
      {[...Array(fullStars)].map((_, i) => (
        <Star key={`full-${i}`} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
      ))}
      {hasHalfStar && <StarHalf className="h-4 w-4 fill-yellow-400 text-yellow-400" />}
      {[...Array(emptyStars)].map((_, i) => (
        <Star key={`empty-${i}`} className="h-4 w-4 text-gray-300" />
      ))}
    </div>
  );
};

export default function HospitalModal({ hospitalId, isOpen, onClose }: HospitalModalProps) {
  const { data: hospital } = useQuery({
    queryKey: [`/api/hospitals/${hospitalId}`],
    enabled: isOpen && !!hospitalId,
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center justify-between mb-2">
            <DialogTitle className="text-xl font-semibold">{hospital?.name}</DialogTitle>
            {hospital?.rating && (
              <div className="flex items-center gap-2">
                <StarRating rating={hospital.rating.average} />
                <span className="text-lg">{hospital.rating.average.toFixed(1)}</span>
              </div>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-medium">About</h3>
            <p className="text-muted-foreground mt-2">
              {hospital?.description || "No description available."}
            </p>
          </div>

          <div>
            <h3 className="text-lg font-medium">Reviews {hospital?.rating && `(${hospital.rating.total})`}</h3>
            <ul className="mt-2 space-y-2 list-disc list-inside text-sm">
              {hospital?.reviews?.map((review) => (
                <li key={review.id}>
                  {review.comment}
                </li>
              ))}
              {!hospital?.reviews?.length && <p className="text-muted-foreground">No reviews yet</p>}
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}