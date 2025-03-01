import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StarHalf, Star, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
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

const LoadingSkeleton = () => (
  <div className="space-y-4">
    <div className="flex items-center gap-2">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-4 w-24" />
    </div>
    <Skeleton className="h-20 w-full" />
    <div className="space-y-4">
      <Skeleton className="h-4 w-32" />
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export default function HospitalModal({ hospital: initialHospital, isOpen, onClose }: HospitalModalProps) {
  const { data: hospital, isLoading } = useQuery<Hospital>({
    queryKey: [`/api/hospitals/${initialHospital.id}`],
    enabled: isOpen && !!initialHospital.id,
    initialData: initialHospital
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        {isLoading ? (
          <LoadingSkeleton />
        ) : hospital ? (
          <>
            <DialogHeader>
              <div className="space-y-2">
                <DialogTitle className="text-xl">{hospital.name}</DialogTitle>
                <div className="flex items-center gap-4">
                  {hospital.location && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4" />
                      <span>
                        Location available
                      </span>
                    </div>
                  )}
                  {hospital.rating && (
                    <div className="flex items-center gap-2">
                      <StarRating rating={hospital.rating.average} />
                      <span className="text-sm text-muted-foreground">
                        ({hospital.rating.average.toFixed(1)}) · {hospital.rating.total} reviews
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-6">
              <div>
                <h3 className="font-semibold mb-2">About</h3>
                <p className="text-sm text-muted-foreground">
                  {hospital.description || "No description available."}
                </p>
              </div>

              {hospital.reviews && hospital.reviews.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3">Reviews ({hospital.reviews.length})</h3>
                  <ScrollArea className="h-[300px] pr-4">
                    <div className="space-y-4">
                      {hospital.reviews.map((review) => (
                        <div key={review.id} className="border-b pb-4">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <StarRating rating={review.rating} />
                              <span className="text-sm">({review.rating}/5)</span>
                              {review.isVerified && (
                                <Badge variant="outline" className="text-xs">
                                  Verified
                                </Badge>
                              )}
                            </div>
                            <span className="text-sm text-muted-foreground">
                              {new Date(review.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">{review.comment}</p>
                          {review.providerRole && (
                            <p className="text-xs text-muted-foreground mt-1">
                              - {review.providerRole}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="py-4 text-center text-muted-foreground">
            Hospital information not available
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}