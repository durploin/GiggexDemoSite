import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Star, StarHalf } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";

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
        <Star key={`full-${i}`} className="h-5 w-5 fill-yellow-400 text-yellow-400" />
      ))}
      {hasHalfStar && <StarHalf className="h-5 w-5 fill-yellow-400 text-yellow-400" />}
      {[...Array(emptyStars)].map((_, i) => (
        <Star key={`empty-${i}`} className="h-5 w-5 text-gray-200" />
      ))}
    </div>
  );
};

export default function HospitalModal({ hospitalId, isOpen, onClose }: HospitalModalProps) {
  const [showAllReviews, setShowAllReviews] = useState(false);

  const { data: hospital } = useQuery({
    queryKey: [`/api/hospitals/${hospitalId}`],
    enabled: isOpen && !!hospitalId,
  });

  const { data: reviews = [] } = useQuery({
    queryKey: [`/api/hospitals/${hospitalId}/reviews`],
    enabled: isOpen && !!hospitalId,
  });

  const displayedReviews = showAllReviews ? reviews : reviews.slice(0, 3);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-4">
            <DialogTitle className="text-2xl font-medium">{hospital?.name}</DialogTitle>
            {hospital?.rating && (
              <div className="flex items-center gap-2">
                <StarRating rating={hospital.rating.average} />
                <span className="text-xl font-medium">{hospital.rating.average.toFixed(1)}</span>
              </div>
            )}
          </div>
        </DialogHeader>

        <div className="py-6 space-y-8">
          <div>
            <h3 className="text-lg font-medium mb-2">About</h3>
            <p className="text-muted-foreground">
              {hospital?.description || "No description available."}
            </p>
          </div>

          <div>
            <h3 className="text-lg font-medium mb-4">
              Reviews {reviews.length > 0 && `(${reviews.length})`}
            </h3>

            {reviews.length === 0 ? (
              <p className="text-muted-foreground">No reviews yet</p>
            ) : (
              <div className="space-y-4">
                {displayedReviews.map((review) => (
                  <div key={review.id} className="border-b pb-4 last:border-0">
                    <div className="flex items-start justify-between mb-2">
                      <StarRating rating={review.rating} />
                      <span className="text-sm text-muted-foreground">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p>{review.comment}</p>
                    {review.isVerified && (
                      <Badge variant="secondary" className="mt-2">
                        Verified Review
                      </Badge>
                    )}
                  </div>
                ))}

                {reviews.length > 3 && (
                  <Button
                    variant="ghost"
                    className="w-full text-primary"
                    onClick={() => setShowAllReviews(!showAllReviews)}
                  >
                    {showAllReviews ? 'Show Less' : 'Show All Reviews'}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}