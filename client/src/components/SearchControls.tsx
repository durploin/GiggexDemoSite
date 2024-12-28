import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { MapPin, Plus, Minus, ArrowRight } from "lucide-react";

interface SearchControlsProps {
  radius: number;
  onRadiusChange: (value: number) => void;
  onResetLocation: () => void;
  onNextRegion?: (nextCity: {name: string; lat: number; lng: number;}) => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
}

// Major city coordinates for cycling
const MAJOR_CITIES = [
  { name: "New York City", lat: 40.7128, lng: -74.0060 },
  { name: "Los Angeles", lat: 34.0522, lng: -118.2437 },
  { name: "Chicago", lat: 41.8781, lng: -87.6298 },
  { name: "Houston", lat: 29.7604, lng: -95.3698 },
  { name: "San Francisco", lat: 37.7749, lng: -122.4194 },
  { name: "Boston", lat: 42.3601, lng: -71.0589 },
  { name: "Seattle", lat: 47.6062, lng: -122.3321 },
  { name: "Miami", lat: 25.7617, lng: -80.1918 },
  { name: "Denver", lat: 39.7392, lng: -104.9903 },
];

export default function SearchControls({ 
  radius, 
  onRadiusChange, 
  onResetLocation, 
  onNextRegion,
  onZoomIn,
  onZoomOut
}: SearchControlsProps) {
  const adjustRadius = (amount: number) => {
    const newRadius = Math.min(Math.max(radius + amount, 10), 100);
    onRadiusChange(newRadius);
  };

  // Assuming location is available in the component's scope.  This needs clarification in the original prompt.
  const location = { lat: 0, lng: 0 }; // Placeholder -  needs to be obtained from context or props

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
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onZoomOut}
            className="h-8 w-8 p-0"
          >
            <Minus className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onZoomIn}
            className="h-8 w-8 p-0"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const currentIndex = MAJOR_CITIES.findIndex(
              city => Math.abs(city.lat - location.lat) < 0.1 && Math.abs(city.lng - location.lng) < 0.1
            );
            const nextIndex = (currentIndex + 1) % MAJOR_CITIES.length;
            const nextCity = MAJOR_CITIES[nextIndex];
            onNextRegion?.(nextCity);
          }}
          className="h-8"
        >
          <ArrowRight className="mr-2 h-4 w-4" />
          Next Region
        </Button>
      </div>
    </div>
  );
}