import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Job, ApplicationStatus, ShiftType } from "@/lib/types";
import { useState, useEffect } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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
  applied: "bg-blue-100 text-blue-800",
  reviewing: "bg-yellow-100 text-yellow-800",
  interviewed: "bg-purple-100 text-purple-800",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  withdrawn: "bg-gray-100 text-gray-800",
} as const;

// Helper function to format shift type
const formatShiftType = (shiftType: ShiftType): string => {
  if (!shiftType || shiftType === 'unknown') return 'Day';
  return shiftType === 'call' ? 'Call' : 
    shiftType.charAt(0).toUpperCase() + shiftType.slice(1).toLowerCase();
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
  const [showNotInterestedDialog, setShowNotInterestedDialog] = useState(false);

  useEffect(() => {
    setIsExpanded(expandAll);
  }, [expandAll]);

  const weeklyRate = Number(job.salary);
  const formattedWeeklyRate = `$${weeklyRate.toLocaleString()}/week`;
  const formattedShiftType = formatShiftType(job.shiftType);

  const toggleCard = (e: React.MouseEvent) => {
    if (!(e.target instanceof HTMLButtonElement)) {
      setIsExpanded(!isExpanded);
    }
  };

  const handleApply = async (e: React.MouseEvent) => {
    e.stopPropagation();
    onApply();
  };

  const handleNotInterested = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowNotInterestedDialog(true);
  };

  const confirmNotInterested = () => {
    if (onNotInterested) {
      onNotInterested();
    }
    setShowNotInterestedDialog(false);
  };

  const statusColor = applicationStatus && STATUS_COLORS[applicationStatus];
  const formattedStatus = applicationStatus?.charAt(0).toUpperCase() + applicationStatus?.slice(1);
  const showStatus = hasApplied && applicationStatus && applicationStatus !== 'applied';

  // Get the specialty name safely
  const specialtyName = typeof job.specialty === 'string' ? job.specialty : 'Unknown Specialty';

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
                  {formattedWeeklyRate}
                </span>
                {hasApplied && applicationStatus === 'applied' && onWithdraw && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 text-xs text-red-600 hover:text-red-700"
                    onClick={(e) => {
                      e.stopPropagation();
                      onWithdraw();
                    }}
                  >
                    Withdraw
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <p className="text-xs text-muted-foreground">{job.hospital?.name}</p>
                {showStatus && statusColor && (
                  <Badge
                    variant="secondary"
                    className={statusColor}
                  >
                    {formattedStatus}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className={`px-2.5 py-0.5 text-xs rounded-full ${
                specialtyName === 'Critical Care'
                  ? 'bg-blue-50 text-blue-600'
                  : 'bg-green-50 text-green-600'
              }`}>
                {specialtyName}
              </span>
              <span className="px-2.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
                {formattedShiftType}
              </span>
            </div>
          </div>

          {isExpanded && (
            <div className="pt-4">
              <div className="space-y-3">
                <div className="grid gap-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{job.hospital?.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <DollarSign className="h-3.5 w-3.5" />
                    <span>{formattedWeeklyRate}</span>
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

                <div className="flex items-center gap-2">
                  {!hasApplied && (
                    <>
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
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={showNotInterestedDialog} onOpenChange={setShowNotInterestedDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hide Job Listing</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to hide this job? It will be removed from your job search results.
              You can always change your preferences later in your profile settings.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Showing</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmNotInterested}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Hide Job
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}