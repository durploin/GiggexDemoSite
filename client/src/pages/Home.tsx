import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import MapView from "@/components/MapView";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import JobList from "@/components/JobList";
import SearchControls from "@/components/SearchControls";

// NYC coordinates
const DEFAULT_CENTER = { lat: 40.7128, lng: -73.9060 };
const DEFAULT_RADIUS = 50;

export default function Home() {
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [center, setCenter] = useState(DEFAULT_CENTER);

  return (
    <div className="min-h-screen bg-background">
      <main className="py-2">
        <div className="grid lg:grid-cols-2 gap-4 px-4">
          {/* Map Section */}
          <Card className="shadow-none border-0 lg:border">
            <CardHeader className="px-0 lg:px-4 py-2">
              <CardTitle className="text-sm font-medium">Job Selection Radius</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-0 lg:p-4">
              <SearchControls
                radius={radius}
                onRadiusChange={setRadius}
                onResetLocation={() => setCenter(DEFAULT_CENTER)}
              />
              <div className="h-[500px]">
                <MapErrorBoundary>
                  <MapView
                    center={center}
                    radius={radius}
                    onCenterChange={setCenter}
                  />
                </MapErrorBoundary>
              </div>
            </CardContent>
          </Card>

          {/* Jobs List Section */}
          <Card className="shadow-none border-0 lg:border">
            <CardHeader className="px-0 lg:px-4 py-2">
              <CardTitle className="text-sm font-medium">Available Jobs</CardTitle>
            </CardHeader>
            <CardContent className="p-0 lg:p-4">
              <JobList
                center={center}
                radius={radius}
              />
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}