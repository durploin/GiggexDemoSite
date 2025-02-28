import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Star, StarHalf } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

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
  const { data: hospital, isLoading, error } = useQuery<Hospital>({
    queryKey: [`/api/hospitals/${hospitalId}/details`],
    enabled: isOpen && !!hospitalId,
  });

  // Debug log to verify data
  console.log('Hospital Modal Data:', { hospitalId, isOpen, hospital, isLoading });

  if (error) {
    console.error("Error fetching hospital data:", error);
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        {/* Debug data display */}
        <div className="mb-4 p-2 bg-gray-100 rounded">
          <pre className="text-xs text-gray-500 overflow-auto">
            Debug Data:
            hospitalId: {hospitalId}
            isLoading: {String(isLoading)}
            data: {JSON.stringify(hospital, null, 2)}
          </pre>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-[200px]" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-[300px]" />
          </div>
        ) : (
          <>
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
                <h3 className="text-lg font-medium">
                  Reviews{hospital?.rating ? ` (${hospital.rating.total})` : ''}
                </h3>
                <div className="mt-4 space-y-4">
                  {hospital?.reviews?.sort((a, b) =>
                    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                  ).map((review) => (
                    <div key={review.id} className="border-b pb-4">
                      <div className="flex items-center justify-between mb-2">
                        <StarRating rating={review.rating} />
                        <span className="text-sm text-muted-foreground">
                          {new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm">{review.comment}</p>
                      {review.providerRole && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {review.providerRole}
                        </p>
                      )}
                    </div>
                  ))}
                  {(!hospital?.reviews || hospital.reviews.length === 0) && (
                    <p className="text-muted-foreground">No reviews yet</p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}