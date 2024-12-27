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
      <main className="container py-6">
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Map Section */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Job Selection Radius</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <SearchControls
                radius={radius}
                onRadiusChange={setRadius}
                onResetLocation={() => setCenter(DEFAULT_CENTER)}
              />
              <div className="h-[600px]">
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
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Available Jobs</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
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