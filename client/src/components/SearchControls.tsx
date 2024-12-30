import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { MapPin, Plus, Minus, ArrowRight } from "lucide-react";

interface SearchControlsProps {
  radius: number;
  onRadiusChange: (value: number) => void;
  onResetLocation: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onNextRegion?: () => void;
}

export default function SearchControls({ 
  radius, 
  onRadiusChange, 
  onResetLocation, 
  onZoomIn,
  onZoomOut,
  onNextRegion
}: SearchControlsProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <Label htmlFor="radius" className="text-sm text-muted-foreground">Search Radius: {radius} miles</Label>
          <div className="touch-manipulation mt-2">
            <Slider
              id="radius"
              min={10}
              max={100}
              step={5}
              value={[radius]}
              onValueChange={([value]) => onRadiusChange(value)}
              className="cursor-pointer touch-manipulation"
            />
          </div>
        </div>
        <Button 
          variant="secondary"
          size="sm"
          onClick={onResetLocation}
          className="h-10 whitespace-nowrap touch-manipulation bg-primary hover:bg-primary/90 text-primary-foreground"
        >
          <MapPin className="mr-2 h-4 w-4" />
          Reset
        </Button>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={onZoomOut}
            className="h-10 w-10 p-0 touch-manipulation bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <Minus className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={onZoomIn}
            className="h-10 w-10 p-0 touch-manipulation bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={onNextRegion}
          className="h-10 touch-manipulation bg-primary hover:bg-primary/90 text-primary-foreground"
        >
          <ArrowRight className="mr-2 h-4 w-4" />
          Next Region
        </Button>
      </div>
    </div>
  );
}