import * as React from "react"
import { cn } from "@/lib/utils"

interface StepProps {
  title: string | React.ReactNode
  description?: string
  isCompleted?: boolean
  isActive?: boolean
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
  hasSubSteps = false,
  hasDocument = false,
  children,
  className,
}: StepProps) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const hasChildren = React.Children.count(children) > 0;

  return (
    <div className={cn("relative", className)}>
      <div className="flex items-center">
        <div
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-full border-2",
            hasChildren && "cursor-pointer hover:bg-accent/10",
            isCompleted
              ? "border-primary bg-primary text-primary-foreground"
              : hasDocument
              ? "border-green-300 bg-green-100 text-green-600"
              : isActive
              ? "border-primary"
              : "border-muted"
          )}
          onClick={() => hasChildren && setIsExpanded(!isExpanded)}
          role={hasChildren ? "button" : undefined}
          tabIndex={hasChildren ? 0 : undefined}
        >
          {isCompleted ? (
            <svg
              className="h-5 w-5"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <span
              className={cn(
                "text-sm font-medium",
                hasDocument ? "text-green-600" : isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              •
            </span>
          )}
        </div>
        <div className="ml-4 min-w-0 flex-1">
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