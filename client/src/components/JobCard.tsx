import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Calendar, Star, StarHalf } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Job, ApplicationStatus, ShiftTypeDetail } from "@/lib/types";
import { useState, useEffect } from "react";
import HospitalModal from "./HospitalModal";

interface JobCardProps {
  job: Job;
  expandAll: boolean;
  onApply: () => void;
  onWithdraw?: () => void;
  onNotInterested?: () => void;
  isApplying: boolean;
  hasApplied?: boolean;
  applicationStatus?: ApplicationStatus;
}

const STATUS_COLORS = {
  pending: "bg-blue-100 text-blue-800",
  reviewing: "bg-yellow-100 text-yellow-800",
  shortlisted: "bg-purple-100 text-purple-800",
  interviewing: "bg-indigo-100 text-indigo-800",
  reference_check: "bg-teal-100 text-teal-800",
  offer_pending: "bg-cyan-100 text-cyan-800",
  offered: "bg-emerald-100 text-emerald-800",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  withdrawn: "bg-gray-100 text-gray-800",
  expired: "bg-slate-100 text-slate-800"
} as const;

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

export default function JobCard({
  job,
  expandAll,
  onApply,
  onWithdraw,
  onNotInterested,
  isApplying,
  hasApplied,
  applicationStatus,
}: JobCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showHospitalModal, setShowHospitalModal] = useState(false);

  useEffect(() => {
    setIsExpanded(expandAll);
  }, [expandAll]);

  const toggleCard = (e: React.MouseEvent) => {
    if (!(e.target instanceof HTMLButtonElement)) {
      setIsExpanded(!isExpanded);
    }
  };

  const handleApply = (e: React.MouseEvent) => {
    e.stopPropagation();
    onApply();
  };

  const handleWithdraw = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onWithdraw) {
      onWithdraw();
    }
  };

  const handleNotInterested = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onNotInterested) {
      onNotInterested();
    }
  };

  const openHospitalModal = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowHospitalModal(true);
  };

  return (
    <>
      <div
        className="border rounded-lg hover:border-primary/50 transition-colors cursor-pointer"
        onClick={toggleCard}
      >
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-medium">{job.title}</h3>
                <span className="text-sm font-medium text-primary">
                  ${job.salary.toLocaleString()}/week
                </span>
                {hasApplied && applicationStatus !== "withdrawn" && onWithdraw && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleWithdraw}
                    className="h-6 text-xs text-red-600 hover:text-red-700"
                  >
                    Withdraw
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <p className="text-xs text-muted-foreground">{job.hospital?.name}</p>
                {job.hospital?.rating && (
                  <div className="flex items-center gap-1">
                    <StarRating rating={job.hospital.rating.average} />
                    <span className="text-xs text-muted-foreground">
                      ({job.hospital.rating.average.toFixed(1)})
                    </span>
                  </div>
                )}
                {applicationStatus && STATUS_COLORS[applicationStatus] && (
                  <Badge variant="secondary" className={STATUS_COLORS[applicationStatus]}>
                    {applicationStatus.charAt(0).toUpperCase() + applicationStatus.slice(1)}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="px-2.5 py-0.5 text-xs rounded-full bg-blue-50 text-blue-600">
                {job.specialty}
              </span>
              <span className="px-2.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
                {job.shiftType?.name || "No Shift Type"}
              </span>
            </div>
          </div>

          {isExpanded && (
            <div className="pt-4">
              <div className="space-y-3">
                <div className="grid gap-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5" />
                      <button
                        onClick={openHospitalModal}
                        className="hover:text-primary underline decoration-muted-foreground/50 hover:decoration-primary"
                      >
                        {job.hospital?.name}
                      </button>
                    </div>
                    {job.hospital?.rating && (
                      <StarRating rating={job.hospital.rating.average} />
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <DollarSign className="h-3.5 w-3.5" />
                    <span>${job.salary.toLocaleString()}/week</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{job.duration}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">{job.description}</p>
                  {job.requirements && (
                    <div>
                      <h4 className="text-sm font-medium mb-1">Requirements:</h4>
                      <p className="text-xs text-muted-foreground">{job.requirements}</p>
                    </div>
                  )}
                </div>

                {!hasApplied && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="submit"
                      className="w-full h-8 text-xs bg-primary hover:bg-primary/90 text-primary-foreground"
                      onClick={handleApply}
                      disabled={isApplying}
                    >
                      {isApplying ? "Applying..." : "Apply Now"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-8 text-xs"
                      onClick={handleNotInterested}
                      disabled={isApplying}
                    >
                      Not Interested
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {job.hospital && (
        <HospitalModal
          hospital={job.hospital}
          isOpen={showHospitalModal}
          onClose={() => setShowHospitalModal(false)}
        />
      )}
    </>
  );
}