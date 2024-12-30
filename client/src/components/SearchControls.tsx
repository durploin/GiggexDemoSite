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

export function NavigationControls({ 
  onResetLocation, 
  onZoomIn,
  onZoomOut,
  onNextRegion
}: Pick<SearchControlsProps, 'onResetLocation' | 'onZoomIn' | 'onZoomOut' | 'onNextRegion'>) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={onZoomOut}
          className="h-8 w-8 p-0 touch-manipulation bg-primary hover:bg-primary/90 text-primary-foreground"
        >
          <Minus className="h-4 w-4" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onZoomIn}
          className="h-8 w-8 p-0 touch-manipulation bg-primary hover:bg-primary/90 text-primary-foreground"
        >
          <Plus className="h-4 w-4" />
        </Button>
        <Button 
          variant="secondary" 
          size="sm"
          onClick={onResetLocation}
          className="h-8 touch-manipulation bg-primary hover:bg-primary/90 text-primary-foreground"
        >
          <MapPin className="mr-1 h-4 w-4" />
          Default Region
        </Button>
      </div>
      <Button
        variant="secondary"
        size="sm"
        onClick={onNextRegion}
        className="h-8 touch-manipulation bg-primary hover:bg-primary/90 text-primary-foreground"
      >
        <ArrowRight className="mr-1 h-4 w-4" />
        Next Region
      </Button>
    </div>
  );
}

export function RadiusControl({ 
  radius, 
  onRadiusChange 
}: Pick<SearchControlsProps, 'radius' | 'onRadiusChange'>) {
  return (
    <div>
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
  );
}

export default function SearchControls(props: SearchControlsProps) {
  return (
    <div className="space-y-4">
      <NavigationControls 
        onResetLocation={props.onResetLocation}
        onZoomIn={props.onZoomIn}
        onZoomOut={props.onZoomOut}
        onNextRegion={props.onNextRegion}
      />
      <RadiusControl
        radius={props.radius}
        onRadiusChange={props.onRadiusChange}
      />
    </div>
  );
}