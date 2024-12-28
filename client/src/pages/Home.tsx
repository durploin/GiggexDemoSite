import { useState, useRef } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import MapView, { type MapViewHandle } from "@/components/MapView";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import JobList from "@/components/JobList";
import JobStats from "@/components/JobStats";
import SearchControls from "@/components/SearchControls";
import { MapPin, BarChart } from "lucide-react";

// NYC coordinates
const DEFAULT_CENTER = { lat: 40.7128, lng: -73.9060 };
type Center = { lat: number; lng: number } | null;
const DEFAULT_RADIUS = 50;

// Major city coordinates for cycling
const CITY_COORDINATES = [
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

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function Home() {
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [center, setCenter] = useState<Center>(null);
  const [showStats, setShowStats] = useState(false);
  const mapRef = useRef<MapViewHandle>(null);

  const handleCenterChange = (newCenter: { lat: number; lng: number }) => {
    setCenter(newCenter);
    setShowStats(false); // Reset to map view when location changes
  };

  const handleNextRegion = () => {
    if (!center) {
      setCenter(CITY_COORDINATES[0]);
      return;
    }

    // Find distances from current location to all cities
    const citiesWithDistances = CITY_COORDINATES.map((city) => ({
      ...city,
      distance: calculateDistance(center.lat, center.lng, city.lat, city.lng),
    }));

    // Sort by distance
    citiesWithDistances.sort((a, b) => a.distance - b.distance);

    // Find current city index
    const currentCityIndex = citiesWithDistances.findIndex(
      (city) => Math.abs(city.lat - center.lat) < 0.1 && Math.abs(city.lng - center.lng) < 0.1
    );

    // Get next city (wrapping around to start if at end)
    const nextIndex = (currentCityIndex + 1) % citiesWithDistances.length;
    const nextCity = citiesWithDistances[nextIndex];

    setCenter({ lat: nextCity.lat, lng: nextCity.lng });
  };

  const getLocationName = () => {
    if (!center) return "Available Jobs";

    // Find the closest major city
    const closestCity = CITY_COORDINATES.reduce((closest, city) => {
      const distance = calculateDistance(center.lat, center.lng, city.lat, city.lng);
      return distance < closest.distance ? { name: city.name, distance } : closest;
    }, { name: "Selected Area", distance: Infinity });

    return `Jobs in ${closestCity.distance <= 50 ? closestCity.name : "Selected Area"} (${radius} mile radius)`;
  };

  const handleZoomIn = () => {
    mapRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut();
  };

  return (
    <div className="min-h-screen bg-background">
      <main>
        <div className="grid lg:grid-cols-2 gap-2">
          {/* Jobs List Section */}
          <Card className="shadow-none border-0 lg:border">
            <CardHeader className="px-2 py-2 sticky top-0 bg-background z-10">
              <CardTitle className="text-base font-medium">{getLocationName()}</CardTitle>
            </CardHeader>
            <CardContent className="p-2">
              <div className="h-[460px] overflow-y-auto">
                {center ? (
                  <JobList center={center} radius={radius} />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
                    <MapPin className="h-12 w-12 mb-4 opacity-50 text-red-500" />
                    <p className="max-w-[250px] text-sm">
                      Click on the map or a red marker to see available jobs in that area
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Map/Stats Section */}
          <Card className="shadow-none border-0 lg:border">
            <CardHeader className="px-2 py-2">
              <div className="flex justify-between items-center">
                <CardTitle className="text-base font-medium">
                  {showStats ? "Job Statistics" : "Job Selection Map"}
                </CardTitle>
                {center && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8"
                    onClick={() => setShowStats(!showStats)}
                  >
                    {showStats ? (
                      <>
                        <MapPin className="h-4 w-4 mr-2" />
                        Show Map
                      </>
                    ) : (
                      <>
                        <BarChart className="h-4 w-4 mr-2" />
                        Show Stats
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-2 p-2">
              {!showStats && (
                <SearchControls
                  radius={radius}
                  onRadiusChange={setRadius}
                  onResetLocation={() => {
                    setCenter(DEFAULT_CENTER);
                    setRadius(DEFAULT_RADIUS);
                  }}
                  onNextRegion={handleNextRegion}
                  onZoomIn={() => mapRef.current?.zoomIn()}
                  onZoomOut={() => mapRef.current?.zoomOut()}
                />
              )}
              <div className="h-[400px]">
                {showStats && center ? (
                  <JobStats center={center} radius={radius} />
                ) : (
                  <MapErrorBoundary>
                    <MapView
                      ref={mapRef}
                      center={center}
                      radius={radius}
                      onCenterChange={handleCenterChange}
                    />
                  </MapErrorBoundary>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}