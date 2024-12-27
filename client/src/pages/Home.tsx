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
        <div className="grid lg:grid-cols-[1fr_400px] gap-6">
          {/* Map Section */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Job Selection Radius</CardTitle>
              </CardHeader>
              <CardContent className="h-[600px] pt-0">
                <MapErrorBoundary>
                  <MapView
                    center={center}
                    radius={radius}
                    onCenterChange={setCenter}
                  />
                </MapErrorBoundary>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            {/* Search Controls Section */}
            <Card>
              <CardHeader>
                <CardTitle>Job Selection Match</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <SearchControls
                  radius={radius}
                  onRadiusChange={setRadius}
                  onResetLocation={() => setCenter(DEFAULT_CENTER)}
                />
              </CardContent>
            </Card>

            {/* Jobs List Section */}
            <Card>
              <CardHeader>
                <CardTitle>Available Jobs</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <JobList
                  center={center}
                  radius={radius}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}