import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

interface SearchControlsProps {
  radius: number;
  onRadiusChange: (value: number) => void;
}

export default function SearchControls({ radius, onRadiusChange }: SearchControlsProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="space-y-4">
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
        </div>
      </CardContent>
    </Card>
  );
}
