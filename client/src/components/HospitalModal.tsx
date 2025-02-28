import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, Star, StarHalf } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

interface HospitalModalProps {
  hospitalId: number;
  isOpen: boolean;
  onClose: () => void;
}

interface HospitalReview {
  id: number;
  rating: number;
  reviewText: string;
  providerRole: string;
  isVerified: boolean;
  createdAt: string;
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
  const [showAllReviews, setShowAllReviews] = useState(false);

  // Fetch hospital details
  const { data: hospital, isLoading: hospitalLoading } = useQuery({
    queryKey: [`/api/hospitals/${hospitalId}`],
    enabled: isOpen && !!hospitalId,
  });

  // Fetch hospital reviews
  const { data: reviews = [], isLoading: reviewsLoading } = useQuery<HospitalReview[]>({
    queryKey: [`/api/hospitals/${hospitalId}/reviews`],
    enabled: isOpen && !!hospitalId,
  });

  const sortedReviews = [...reviews].sort((a, b) => 
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const displayedReviews = showAllReviews ? sortedReviews : sortedReviews.slice(0, 3);

  const isLoading = hospitalLoading || reviewsLoading;

  return (
    <Dialog open={isOpen} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        {isLoading ? (
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-gray-200 rounded w-1/3"></div>
            <div className="h-4 bg-gray-200 rounded w-full"></div>
            <div className="h-4 bg-gray-200 rounded w-2/3"></div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="text-xl">{hospital?.name}</DialogTitle>
                {hospital?.rating && (
                  <div className="flex items-center gap-4">
                    <StarRating rating={hospital.rating.average} />
                    <span className="text-lg font-semibold">
                      {hospital.rating.average.toFixed(1)}
                    </span>
                  </div>
                )}
              </div>
            </DialogHeader>

            <div className="mt-4 space-y-6">
              <div>
                <h3 className="text-lg font-semibold mb-2">About</h3>
                <p className="text-sm text-muted-foreground">
                  {hospital?.description || "No description available."}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold">
                    Reviews {reviews.length > 0 && `(${reviews.length})`}
                  </h3>
                </div>

                {reviews.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No reviews yet</p>
                ) : (
                  <div className="space-y-4">
                    {displayedReviews.map((review) => (
                      <div key={review.id} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <StarRating rating={review.rating} />
                          <span className="text-sm text-muted-foreground">
                            {new Date(review.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm mb-2">{review.reviewText}</p>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {review.providerRole || "Healthcare Provider"}
                          </span>
                          {review.isVerified && (
                            <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded-full">
                              Verified
                            </span>
                          )}
                        </div>
                      </div>
                    ))}

                    {reviews.length > 3 && (
                      <Button
                        variant="ghost"
                        className="w-full mt-2"
                        onClick={() => setShowAllReviews(!showAllReviews)}
                      >
                        {showAllReviews ? (
                          <div className="flex items-center gap-1">
                            Show Less <ChevronUp className="h-4 w-4" />
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            Show All Reviews <ChevronDown className="h-4 w-4" />
                          </div>
                        )}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}