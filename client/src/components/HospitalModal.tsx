import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Star, StarHalf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Hospital } from "@/lib/types";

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

export default function HospitalModal({ hospital, isOpen, onClose }: HospitalModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-semibold">{hospital?.name}</DialogTitle>
            {hospital?.rating && (
              <div className="flex items-center gap-2">
                <StarRating rating={hospital.rating.average} />
                <span className="text-lg font-medium">{hospital.rating.average.toFixed(1)}</span>
              </div>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-medium mb-2">About</h3>
            <p className="text-muted-foreground">
              {hospital?.description || "No description available."}
            </p>
          </div>

          <div>
            <h3 className="text-lg font-medium mb-2">
              Reviews {hospital?.rating && `(${hospital.rating.total})`}
            </h3>

            {hospital?.reviews?.length > 0 ? (
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" className="w-full justify-between">
                    Show Reviews
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <ScrollArea className="h-[300px] w-full">
                    <div className="space-y-4 pr-4">
                      {[...hospital.reviews]
                        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                        .map((review) => (
                          <div key={review.id} className="border-b pb-4">
                            <div className="flex justify-between mb-2">
                              <span className="font-medium">Rating: {review.rating}/5</span>
                              <span className="text-sm text-muted-foreground">
                                {new Date(review.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p>{review.comment}</p>
                            {review.providerRole && (
                              <p className="text-sm text-muted-foreground mt-1">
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
              <p className="text-muted-foreground">No reviews yet</p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}