import { Card, CardContent } from "@/components/ui/card";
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
    <Card>
      <CardContent className="pt-6">
        <div className="space-y-6">
          <div>
            <Label htmlFor="radius">Search Radius: {radius} miles</Label>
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
            className="w-full"
            onClick={onResetLocation}
          >
            <MapPin className="mr-2 h-4 w-4" />
            Reset to NYC Area
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}