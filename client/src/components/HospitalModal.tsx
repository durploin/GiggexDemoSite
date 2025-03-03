import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Star, StarHalf } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Hospital } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";

interface HospitalModalProps {
  hospital: Hospital;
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

export default function HospitalModal({ hospital: initialHospital, isOpen, onClose }: HospitalModalProps) {
  // Fetch full hospital data including reviews when modal is open
  const { data: hospitalData, isLoading } = useQuery<Hospital>({
    queryKey: [`/api/hospitals/${initialHospital.id}`],
    enabled: isOpen, // Only fetch when modal is open
  });

  const hospital = hospitalData || initialHospital;
  const rating = hospital?.rating?.average ? Number(hospital.rating.average) : 0;

  console.log('Hospital data in modal:', hospital); // Debug log

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div>
              <DialogTitle className="text-xl font-bold">{hospital.name}</DialogTitle>
            </div>
            {hospital.rating && (
              <div className="text-right">
                <div className="flex items-center gap-2">
                  <StarRating rating={rating} />
                  <span className="font-medium">{rating.toFixed(1)}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {hospital.rating.total} reviews
                </p>
              </div>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-medium mb-2">About</h3>
            <p className="text-sm text-muted-foreground">
              {hospital?.description || "No description available."}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-2">Reviews</h3>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading reviews...</p>
            ) : hospital.reviews && hospital.reviews.length > 0 ? (
              <div className="space-y-3">
                {hospital.reviews.map((review) => (
                  <div key={review.id} className="border-b pb-3">
                    <div className="flex items-center gap-2 mb-1">
                      <StarRating rating={review.rating} />
                      <span className="text-sm">{review.rating}/5</span>
                      {review.providerRole && (
                        <span className="text-sm text-muted-foreground">
                          - {review.providerRole}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{review.comment}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-muted-foreground">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </span>
                      {review.isVerified && (
                        <Badge variant="secondary" className="text-xs">
                          Verified Review
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No reviews yet</p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}