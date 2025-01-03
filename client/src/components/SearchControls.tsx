import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";

interface SearchControlsProps {
  radius: number;
  onRadiusChange: (value: number) => void;
  onResetLocation: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onNextRegion?: () => void;
  viewType: 'map' | 'statistics'; // Make viewType required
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
          className="h-8 w-[110px] touch-manipulation"
        >
          Zoom Out
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onZoomIn}
          className="h-8 w-[110px] touch-manipulation"
        >
          Zoom In
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <Button 
          variant="secondary" 
          size="sm"
          onClick={onResetLocation}
          className="h-8 touch-manipulation w-[110px]"
        >
          Default Region
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onNextRegion}
          className="h-8 touch-manipulation w-[110px]"
        >
          Next Region
        </Button>
      </div>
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
      {props.viewType === 'map' && (
        <RadiusControl
          radius={props.radius}
          onRadiusChange={props.onRadiusChange}
        />
      )}
    </div>
  );
}