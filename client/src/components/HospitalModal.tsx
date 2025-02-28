import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HospitalModalProps {
  hospitalId: number;
  isOpen: boolean;
  onClose: () => void;
}

export default function HospitalModal({ hospitalId, isOpen, onClose }: HospitalModalProps) {
  const { data: hospital } = useQuery({
    queryKey: [`/api/hospitals/${hospitalId}`],
    enabled: isOpen && !!hospitalId,
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">{hospital?.name}</DialogTitle>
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
                  <div className="space-y-4 mt-4">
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