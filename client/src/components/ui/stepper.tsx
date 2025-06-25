import * as React from "react"
import { cn } from "@/lib/utils"

interface StepProps {
  title: string | React.ReactNode
  description?: string
  isCompleted?: boolean
  isActive?: boolean
  isVisited?: boolean
  hasSubSteps?: boolean
  hasDocument?: boolean
  children?: React.ReactNode
  className?: string
}

export function Step({
  title,
  description,
  isCompleted = false,
  isActive = false,
  isVisited = false,
  hasSubSteps = false,
  hasDocument = false,
  children,
  className,
}: StepProps) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const hasChildren = React.Children.count(children) > 0;

  return (
    <div className={cn("relative", className)}>
      <div className="flex items-start">
        <div
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-full border-2 flex-shrink-0",
            hasChildren && "cursor-pointer hover:bg-accent/10",
            isCompleted
              ? "border-green-500 bg-green-100 text-green-600"
              : hasDocument
              ? "border-green-500 bg-green-100 text-green-600"
              : isVisited
              ? "border-amber-500 bg-amber-100 text-amber-600"
              : "border-gray-300 bg-gray-50 text-gray-400"
          )}
          onClick={() => hasChildren && setIsExpanded(!isExpanded)}
          role={hasChildren ? "button" : undefined}
          tabIndex={hasChildren ? 0 : undefined}
        >
          <span
            className={cn(
              "text-xs font-medium",
              isCompleted || hasDocument 
                ? "text-green-600" 
                : isVisited 
                ? "text-amber-600" 
                : "text-gray-400"
            )}
          >
            •
          </span>
        </div>
        <div className="ml-3 min-w-0 flex-1 -mt-0.5">
          <h3
            className={cn(
              "text-sm font-medium leading-6",
              isActive ? "text-foreground" : "text-muted-foreground"
            )}
            onClick={() => hasChildren && setIsExpanded(!isExpanded)}
            style={{ cursor: hasChildren ? 'pointer' : 'default' }}
          >
            {title}
          </h3>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {children && (
        <div
          className={cn(
            "ml-4 border-l pl-8",
            isExpanded ? "opacity-100 h-auto pt-4" : "opacity-0 h-0 overflow-hidden"
          )}
          style={{
            transition: "opacity 0.2s ease-in-out, height 0.2s ease-in-out, padding-top 0.2s ease-in-out"
          }}
        >
          {children}
        </div>
      )}
    </div>
  )
}

interface StepperProps {
  children: React.ReactNode
  className?: string
}

export function Stepper({ children, className }: StepperProps) {
  return (
    <div className={cn("space-y-4", className)}>
      {children}
    </div>
  )
}