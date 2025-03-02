import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Star, StarHalf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import type { Hospital } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";

interface HospitalModalProps {
  hospital: Hospital;
  isOpen: boolean;
  onClose: () => void;
}

const StarRating = ({ rating }: { rating: number | string }) => {
  const ratingNum = typeof rating === 'string' ? parseFloat(rating) : rating;
  const fullStars = Math.floor(ratingNum);
  const hasHalfStar = ratingNum % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: fullStars }).map((_, i) => (
        <Star key={`full-${i}`} className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
      ))}
      {hasHalfStar && <StarHalf className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />}
      {Array.from({ length: emptyStars }).map((_, i) => (
        <Star key={`empty-${i}`} className="h-3.5 w-3.5 text-gray-300" />
      ))}
    </div>
  );
};

export default function HospitalModal({ hospital: initialHospital, isOpen, onClose }: HospitalModalProps) {
  // Fetch full hospital data including reviews when modal is open
  const { data: hospitalData } = useQuery<Hospital>({
    queryKey: [`/api/hospitals/${initialHospital.id}`],
    enabled: isOpen, // Only fetch when modal is open
  });

  // Use the fetched data if available, otherwise fall back to initial data
  const hospital = hospitalData || initialHospital;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-white/95 backdrop-blur-sm shadow-lg">
        <DialogHeader className="border-b pb-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <DialogTitle className="text-lg font-medium">{hospital?.name}</DialogTitle>
              {hospital?.rating && (
                <div className="flex items-center gap-1.5">
                  <StarRating rating={hospital.rating.average} />
                  <span className="text-sm font-medium text-gray-600">
                    {typeof hospital.rating.average === 'string' 
                      ? parseFloat(hospital.rating.average).toFixed(1)
                      : hospital.rating.average.toFixed(1)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div>
            <h3 className="text-sm font-medium mb-2 text-gray-700">About</h3>
            <p className="text-sm text-gray-600">
              {hospital?.description || "No description available."}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-3 text-gray-700">
              Reviews {hospital?.rating?.total ? `(${hospital.rating.total})` : ''}
            </h3>

            {hospital?.reviews?.length ? (
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button 
                    variant="ghost" 
                    className="w-full justify-between h-8 text-xs hover:bg-gray-100"
                  >
                    Show Reviews
                    <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <ScrollArea className="h-[300px] w-full mt-3">
                    <div className="space-y-4 pr-4">
                      {hospital.reviews
                        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                        .map((review) => (
                          <div key={review.id} className="border-b pb-4">
                            <div className="flex justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <StarRating rating={review.rating} />
                                <span className="text-xs font-medium text-gray-600">{review.rating}/5</span>
                                {review.isVerified && (
                                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5">
                                    Verified
                                  </Badge>
                                )}
                              </div>
                              <span className="text-xs text-gray-500">
                                {new Date(review.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600">{review.comment}</p>
                            {review.providerRole && (
                              <p className="text-xs text-gray-500 mt-1">
                                - {review.providerRole}
                              </p>
                            )}
                          </div>
                        ))}
                    </div>
                  </ScrollArea>
                </CollapsibleContent>
              </Collapsible>
            ) : (
              <p className="text-sm text-gray-500">No reviews yet</p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}