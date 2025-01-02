import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Job } from "@/lib/types";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface JobCardProps {
  job: Job;
  expandAll: boolean;
  onApply: () => void;
  onWithdraw?: () => void;
  isApplying: boolean;
  hasApplied?: boolean;
  applicationStatus?: string;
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
  isApplying,
  hasApplied,
  applicationStatus 
}: JobCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  // Update isExpanded when expandAll changes
  useEffect(() => {
    setIsExpanded(expandAll);
  }, [expandAll]);

  const weeklyRate = Number(job.salary);
  const formattedWeeklyRate = `$${weeklyRate.toLocaleString()}/week`;

  // Format shift type to be properly capitalized and remove underscores
  const formattedShiftType = job.shiftType === 'on_call' ? 'Call' : 
    job.shiftType.charAt(0).toUpperCase() + job.shiftType.slice(1);

  const toggleCard = (e: React.MouseEvent) => {
    // Don't toggle if clicking buttons
    if (!(e.target instanceof HTMLButtonElement)) {
      setIsExpanded(!isExpanded);
    }
  };

  const handleApply = async (e: React.MouseEvent) => {
    e.stopPropagation();

    // Get the Applications tab element position
    const applicationsTab = document.querySelector('[href="/applications"]');
    if (!applicationsTab) return onApply();

    const tabRect = applicationsTab.getBoundingClientRect();
    const cardRect = e.currentTarget.getBoundingClientRect();

    // Calculate the animation target position
    const targetX = tabRect.left - cardRect.left + (tabRect.width / 2);
    const targetY = tabRect.top - cardRect.top;

    // Start the animation
    setIsAnimating(true);

    // Create a clone of the card for animation
    const clone = document.createElement('div');
    clone.className = 'fixed top-0 left-0 z-50 pointer-events-none';
    clone.style.width = `${cardRect.width}px`;
    clone.style.transform = `translate(${cardRect.left}px, ${cardRect.top}px)`;
    document.body.appendChild(clone);

    // Animate the clone
    const animation = clone.animate([
      { transform: `translate(${cardRect.left}px, ${cardRect.top}px) scale(1)` },
      { transform: `translate(${cardRect.left + targetX}px, ${cardRect.top + targetY}px) scale(0.2)` }
    ], {
      duration: 500,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)'
    });

    // Clean up and trigger the actual apply action
    animation.onfinish = () => {
      clone.remove();
      setIsAnimating(false);
      onApply();
    };
  };

  const statusColor = applicationStatus && STATUS_COLORS[applicationStatus as keyof typeof STATUS_COLORS];
  const formattedStatus = applicationStatus?.charAt(0).toUpperCase() + applicationStatus?.slice(1);

  return (
    <motion.div 
      className="border rounded-lg hover:border-primary/50 transition-colors cursor-pointer"
      onClick={toggleCard}
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.2 }}
    >
      <div className="px-4 py-3 flex items-center justify-between hover:bg-muted/5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium">{job.title}</h3>
            <span className="text-sm font-medium text-primary">
              {formattedWeeklyRate}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">{job.hospital?.name}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`px-2.5 py-0.5 text-xs rounded-full ${
            job.specialty === 'Critical Care' 
              ? 'bg-blue-50 text-blue-600' 
              : 'bg-green-50 text-green-600'
          }`}>
            {job.specialty}
          </span>
          <span className="px-2.5 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
            {formattedShiftType}
          </span>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div 
            className="px-4 pb-4"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="space-y-3 pt-2">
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
                <div>
                  <h4 className="text-sm font-medium mb-1">Requirements:</h4>
                  <p className="text-xs text-muted-foreground">{job.requirements}</p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                {hasApplied ? (
                  <div className="flex items-center gap-2 w-full">
                    <Badge 
                      variant="secondary"
                      className={statusColor}
                    >
                      {formattedStatus}
                    </Badge>
                    {applicationStatus === 'applied' && onWithdraw && (
                      <Button 
                        variant="outline"
                        size="sm"
                        className="ml-auto text-xs text-red-600 hover:text-red-700"
                        onClick={(e) => {
                          e.stopPropagation();
                          onWithdraw();
                        }}
                      >
                        Withdraw
                      </Button>
                    )}
                  </div>
                ) : (
                  <Button 
                    type="submit"
                    className="w-full h-8 text-xs bg-primary hover:bg-primary/90 text-primary-foreground" 
                    onClick={handleApply}
                    disabled={isApplying || isAnimating}
                  >
                    {isApplying ? "Applying..." : "Apply Now"}
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}