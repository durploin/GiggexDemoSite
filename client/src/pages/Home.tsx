import { useState, useRef, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import MapView, { type MapViewHandle } from "@/components/MapView";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import JobList from "@/components/JobList";
import JobStats from "@/components/JobStats";
import SearchControls from "@/components/SearchControls";
import { MapPin, BarChart } from "lucide-react";
import { useUser } from "@/hooks/use-user";

// NYC coordinates
const DEFAULT_CENTER = { lat: 40.7128, lng: -73.9060 };
type Center = { lat: number; lng: number } | null;
const DEFAULT_RADIUS = 50;

// Ordered list of cities for geographical progression (East to West)
const CITY_COORDINATES = [
  // NYC and surrounding areas
  { name: "New York", lat: 40.7128, lng: -74.0060 },
  { name: "Long Island", lat: 40.7539, lng: -73.7147 },
  { name: "Staten Island", lat: 40.5850, lng: -74.0847 },
  { name: "Bronx", lat: 40.8807, lng: -73.8780 },
  // East Coast Cities
  { name: "Boston", lat: 42.3601, lng: -71.0589 },
  { name: "Philadelphia", lat: 39.9526, lng: -75.1652 },
  { name: "Baltimore", lat: 39.2904, lng: -76.6122 },
  // Southeast
  { name: "Miami", lat: 25.7617, lng: -80.1918 },
  // Midwest & South
  { name: "Cleveland", lat: 41.4993, lng: -81.6944 },
  { name: "Chicago", lat: 41.8781, lng: -87.6298 },
  { name: "Rochester", lat: 44.0121, lng: -92.4802 },
  { name: "Nashville", lat: 36.1627, lng: -86.7816 },
  { name: "Houston", lat: 29.7604, lng: -95.3698 },
  // West
  { name: "Denver", lat: 39.7392, lng: -104.9903 },
  { name: "Seattle", lat: 47.6062, lng: -122.3321 },
  { name: "San Francisco", lat: 37.7749, lng: -122.4194 },
  { name: "Los Angeles", lat: 34.0522, lng: -118.2437 }
];

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function Home() {
  const { user } = useUser();
  const [radius, setRadius] = useState(user?.defaultRadius || DEFAULT_RADIUS);
  const [center, setCenter] = useState<Center>(user?.defaultLocation || null);
  const [showStats, setShowStats] = useState(false);
  const [jobCount, setJobCount] = useState(0);
  const mapRef = useRef<MapViewHandle>(null);

  useEffect(() => {
    if (user?.defaultLocation) {
      setCenter(user.defaultLocation);
    }
    if (user?.defaultRadius) {
      setRadius(user.defaultRadius);
    }
  }, [user?.defaultLocation, user?.defaultRadius]);

  const handleResetToDefault = () => {
    if (user?.defaultLocation) {
      setCenter(user.defaultLocation);
    } else {
      setCenter(DEFAULT_CENTER);
    }
    setRadius(user?.defaultRadius || DEFAULT_RADIUS);
  };

  const handleCenterChange = (newCenter: { lat: number; lng: number }) => {
    setCenter(newCenter);
  };

  const handleNextRegion = () => {
    if (!center) {
      setCenter(CITY_COORDINATES[0]);
      return;
    }

    // Find current city in the sequence
    const currentCity = CITY_COORDINATES.find(city =>
      Math.abs(city.lat - center.lat) < 0.1 && Math.abs(city.lng - center.lng) < 0.1
    );

    if (!currentCity) {
      // If not at a known city, find the nearest city east of current position
      const nextCity = CITY_COORDINATES.find(city => city.lng < center.lng) || CITY_COORDINATES[0];
      setCenter({ lat: nextCity.lat, lng: nextCity.lng });
    } else {
      // Get current index and move to next city
      const currentIndex = CITY_COORDINATES.findIndex(city => city.name === currentCity.name);
      const nextIndex = (currentIndex + 1) % CITY_COORDINATES.length;
      setCenter({
        lat: CITY_COORDINATES[nextIndex].lat,
        lng: CITY_COORDINATES[nextIndex].lng
      });
    }
  };

  const getLocationName = () => {
    if (!center) return "Select Location to View Jobs";

    // Find the closest major city
    const closestCity = CITY_COORDINATES.reduce((closest, city) => {
      const distance = calculateDistance(center.lat, center.lng, city.lat, city.lng);
      return distance < closest.distance ? { name: city.name, distance } : closest;
    }, { name: "", distance: Infinity });

    return `Jobs in ${closestCity.distance <= 25 ? closestCity.name : 'Selected Area'} (${radius} mile radius)`;
  };

  return (
    <div className="min-h-screen bg-background">
      <main>
        <div className="grid md:grid-cols-2 gap-2 p-2 md:gap-4 md:p-4">
          {/* Jobs List Section */}
          <Card className="shadow-none border-0 md:border order-2 md:order-1">
            <CardHeader className="px-2 py-2 md:px-4 md:py-3 sticky top-0 bg-background z-10">
              <div>
                <CardTitle className="text-base font-medium break-words">{getLocationName()}</CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  {center ? (
                    `${jobCount} jobs in ${user?.specialties.join(', ') || 'all specialties'}`
                  ) : (
                    user?.specialties.length === 0
                      ? "All Specialties"
                      : user?.specialties.join(", ")
                  )}
                </p>
              </div>
            </CardHeader>
            <CardContent className="p-2 md:p-4">
              <div className="h-[calc(100vh-16rem)] md:h-[calc(100vh-12rem)] overflow-y-auto overscroll-contain">
                {center ? (
                  <JobList
                    center={center}
                    radius={radius}
                    specialties={user?.specialties || []}
                    onJobsUpdate={setJobCount}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
                    <MapPin className="h-12 w-12 mb-4 opacity-50 text-red-500" />
                    <p className="max-w-[250px] text-sm">
                      Tap on the map or a red marker to see available jobs in that area
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Map/Stats Section */}
          <Card className="shadow-none border-0 md:border order-1 md:order-2">
            <CardHeader className="px-2 py-2 md:px-4 md:py-3">
              <div className="flex justify-between items-center">
                <CardTitle className="text-base font-medium">
                  {showStats ? "Job Statistics" : "Job Selection Map"}
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 touch-manipulation"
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
              </div>
            </CardHeader>
            <CardContent className="space-y-2 p-2 md:p-4">
              {!showStats && (
                <SearchControls
                  radius={radius}
                  onRadiusChange={setRadius}
                  onResetLocation={handleResetToDefault}
                  onNextRegion={handleNextRegion}
                  onZoomIn={() => mapRef.current?.zoomIn()}
                  onZoomOut={() => mapRef.current?.zoomOut()}
                />
              )}
              <div className="h-[250px] md:h-[400px] touch-manipulation">
                {showStats && center ? (
                  <JobStats />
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