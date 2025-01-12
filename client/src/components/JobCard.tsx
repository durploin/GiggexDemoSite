import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Job, ApplicationStatus } from "@/lib/types";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCardAnimation } from "@/hooks/use-card-animation";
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
  onApplyAnimationComplete?: () => void;
  animate?: boolean;
}

const STATUS_COLORS = {
  applied: "bg-blue-100 text-blue-800",
  reviewing: "bg-yellow-100 text-yellow-800",
  interviewed: "bg-purple-100 text-purple-800",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  withdrawn: "bg-gray-100 text-gray-800",
} as const;

export default function JobCard({
  job,
  expandAll,
  onApply,
  onWithdraw,
  onNotInterested,
  isApplying,
  hasApplied,
  applicationStatus,
  onApplyAnimationComplete,
  animate = true,
}: JobCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showNotInterestedDialog, setShowNotInterestedDialog] = useState(false);
  const [isAppliedAnimating, setIsAppliedAnimating] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsExpanded(expandAll);
  }, [expandAll]);

  const weeklyRate = Number(job.salary);
  let formattedWeeklyRate = `$${weeklyRate.toLocaleString()}/week`;

  const formattedShiftType = job.shiftType === 'call' ? 'Call' :
    job.shiftType.charAt(0).toUpperCase() + job.shiftType.slice(1);

  const toggleCard = (e: React.MouseEvent) => {
    if (!(e.target instanceof HTMLButtonElement)) {
      setIsExpanded(!isExpanded);
    }
  };

  const handleApply = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsAppliedAnimating(true);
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

  // Get the specialty name safely, handling both string and object cases
  const specialtyName = typeof job.specialty === 'string' ? job.specialty : job.specialty?.name || 'Unknown Specialty';

  const cardVariants = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { 
      opacity: 0,
      x: 300,
      transition: { 
        duration: 0.5,
        ease: "easeOut"
      }
    }
  };

  return (
    <>
      <motion.div
        ref={cardRef}
        className="border rounded-lg hover:border-primary/50 transition-colors cursor-pointer"
        onClick={toggleCard}
        layout
        variants={cardVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        onAnimationComplete={() => {
          if (isAppliedAnimating) {
            onApplyAnimationComplete?.();
          }
        }}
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

          <AnimatePresence>
            {isExpanded && (
              <motion.div
                className="pt-4"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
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
                          disabled={isApplying || isAppliedAnimating}
                        >
                          {isApplying ? "Applying..." : "Apply Now"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full h-8 text-xs"
                          onClick={handleNotInterested}
                          disabled={isApplying || isAppliedAnimating}
                        >
                          Not Interested
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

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