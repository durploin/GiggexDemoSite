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
  viewType: 'map' | 'statistics';
}

export function NavigationControls({ 
  onResetLocation, 
  onZoomIn,
  onZoomOut,
  onNextRegion
}: Pick<SearchControlsProps, 'onResetLocation' | 'onZoomIn' | 'onZoomOut' | 'onNextRegion'>) {
  return (
    <div className="flex w-full">
      <div className="flex-1 flex justify-start gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={onZoomOut}
          className="flex-1 h-8 touch-manipulation"
        >
          Zoom Out
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onZoomIn}
          className="flex-1 h-8 touch-manipulation"
        >
          Zoom In
        </Button>
      </div>
      <div className="flex-1 flex justify-end gap-2">
        <Button 
          variant="secondary" 
          size="sm"
          onClick={onResetLocation}
          className="flex-1 h-8 touch-manipulation"
        >
          Default Region
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onNextRegion}
          className="flex-1 h-8 touch-manipulation"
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
    <div className="space-y-4 w-full">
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