import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { MapPin, Star, StarHalf, Calendar } from "lucide-react";
import type { Hospital, HospitalReview } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

interface ReviewCardProps {
  review: HospitalReview;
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

const ReviewCard = ({ review }: ReviewCardProps) => (
  <Card className="mb-4">
    <CardContent className="pt-6">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <StarRating rating={review.rating} />
          <span className="text-sm text-muted-foreground">
            {review.providerRole || 'Healthcare Provider'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            {new Date(review.createdAt).toLocaleDateString()}
          </span>
        </div>
      </div>
      <p className="text-sm">{review.comment}</p>
      {review.isVerified && (
        <Badge variant="secondary" className="mt-2">
          Verified Review
        </Badge>
      )}
    </CardContent>
  </Card>
);

export default function HospitalDetail() {
  const { id } = useParams<{ id: string }>();

  const { data: hospital, isLoading: hospitalLoading } = useQuery<Hospital>({
    queryKey: [`/api/hospitals/${id}`],
    enabled: !!id,
  });

  const { data: reviews = [], isLoading: reviewsLoading } = useQuery<HospitalReview[]>({
    queryKey: [`/api/hospitals/${id}/reviews`],
    enabled: !!id,
  });

  if (hospitalLoading || reviewsLoading) {
    return (
      <div className="container mx-auto p-4">
        <Card>
          <CardContent className="p-6">
            <Skeleton className="h-8 w-1/3 mb-4" />
            <Skeleton className="h-4 w-full mb-2" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!hospital) {
    return (
      <div className="container mx-auto p-4">
        <Card>
          <CardContent className="p-6">
            <p className="text-muted-foreground">Hospital not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-2xl font-bold mb-2">{hospital.name}</CardTitle>
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-4 w-4" />
                <span>Location details will be displayed here</span>
              </div>
            </div>
            {hospital.rating && (
              <div className="text-right">
                <div className="flex items-center gap-2">
                  <StarRating rating={hospital.rating.average} />
                  <span className="font-medium">{hospital.rating.average.toFixed(1)}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {hospital.rating.total} reviews
                </p>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-2">About {hospital.name}</h3>
              <p className="text-muted-foreground">
                Detailed hospital description will be displayed here.
              </p>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-4">Reviews</h3>
              {reviews.length === 0 ? (
                <p className="text-muted-foreground">No reviews yet</p>
              ) : (
                <div>
                  {reviews.map((review) => (
                    <ReviewCard key={review.id} review={review} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
