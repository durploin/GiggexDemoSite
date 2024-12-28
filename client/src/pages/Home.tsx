import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import MapView from "@/components/MapView";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import JobList from "@/components/JobList";
import JobStats from "@/components/JobStats";
import SearchControls from "@/components/SearchControls";
import { MapPin, BarChart } from "lucide-react";

// NYC coordinates
const DEFAULT_CENTER = { lat: 40.7128, lng: -73.9060 };
type Center = { lat: number; lng: number } | null;
const DEFAULT_RADIUS = 50;

export default function Home() {
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [center, setCenter] = useState<Center>(null);
  const [showStats, setShowStats] = useState(false);

  const handleCenterChange = (newCenter: { lat: number; lng: number }) => {
    setCenter(newCenter);
  };

  return (
    <div className="min-h-screen bg-background">
      <main>
        <div className="grid lg:grid-cols-2 gap-2">
          {/* Jobs List Section - Moved to top */}
          <Card className="shadow-none border-0 lg:border">
            <CardHeader className="px-2 py-2 sticky top-0 bg-background z-10">
              <CardTitle className="text-base font-medium">Available Jobs</CardTitle>
            </CardHeader>
            <CardContent className="p-2">
              <div className="h-[460px] overflow-y-auto">
                {center ? (
                  <JobList
                    center={center}
                    radius={radius}
                  />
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
              <SearchControls
                radius={radius}
                onRadiusChange={setRadius}
                onResetLocation={() => {
                  setCenter(DEFAULT_CENTER);
                  setRadius(DEFAULT_RADIUS);
                }}
              />
              <div className="h-[400px]">
                {showStats && center ? (
                  <JobStats center={center} radius={radius} />
                ) : (
                  <MapErrorBoundary>
                    <MapView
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