import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { MapPin } from "lucide-react";

interface SearchControlsProps {
  radius: number;
  onRadiusChange: (value: number) => void;
  onResetLocation: () => void;
}

export default function SearchControls({ radius, onRadiusChange, onResetLocation }: SearchControlsProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <Label htmlFor="radius" className="text-sm text-muted-foreground">Search Radius: {radius} miles</Label>
          <Slider
            id="radius"
            min={10}
            max={100}
            step={5}
            value={[radius]}
            onValueChange={([value]) => onRadiusChange(value)}
            className="mt-2"
          />
        </div>
        <Button 
          variant="outline" 
          size="sm"
          onClick={onResetLocation}
          className="whitespace-nowrap"
        >
          <MapPin className="mr-2 h-4 w-4" />
          Reset to Default
        </Button>
      </div>
    </div>
  );
}