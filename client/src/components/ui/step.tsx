import { FC, ReactNode } from 'react';
import { cn } from "@/lib/utils";

interface StepProps {
  title: string;
  description?: string;
  isActive?: boolean;
  children?: ReactNode;
  className?: string;
}

export const Step: FC<StepProps> = ({
  title,
  description,
  isActive = false,
  children,
  className
}) => {
  return (
    <div className={cn(
      "relative pl-8 pb-8",
      "before:absolute before:left-2 before:top-2 before:h-full before:w-[2px]",
      isActive ? "before:bg-primary" : "before:bg-border",
      className
    )}>
      <div className={cn(
        "absolute left-0 top-1 h-4 w-4 rounded-full border-2",
        isActive ? "border-primary bg-background" : "border-muted bg-muted"
      )} />
      <div className="space-y-1">
        <h4 className="text-sm font-medium leading-none">{title}</h4>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
        {children && (
          <div className="pt-4">
            {children}
          </div>
        )}
      </div>
    </div>
  );
};

export default Step;
