import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import MapView from "@/components/MapView";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import JobList from "@/components/JobList";
import SearchControls from "@/components/SearchControls";
import { useQuery } from "@tanstack/react-query";
import type { JobResponse } from "@/lib/types";

// NYC coordinates
const DEFAULT_CENTER = { lat: 40.7128, lng: -73.9060 };
const DEFAULT_RADIUS = 50;

export default function Home() {
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [center, setCenter] = useState(DEFAULT_CENTER);

  const { data: jobs = [] } = useQuery<JobResponse>({
    queryKey: [`/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}`],
  });

  return (
    <div className="min-h-screen bg-background">
      <main>
        <div className="grid lg:grid-cols-2 gap-2">
          {/* Map Section */}
          <Card className="shadow-none border-0 lg:border">
            <CardHeader className="px-2 py-2">
              <CardTitle className="text-base font-medium">Job Selection Map</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 p-2">
              <SearchControls
                radius={radius}
                onRadiusChange={setRadius}
                onResetLocation={() => setCenter(DEFAULT_CENTER)}
              />
              <div className="h-[400px]">
                <MapErrorBoundary>
                  <MapView
                    center={center}
                    radius={radius}
                    onCenterChange={setCenter}
                    jobs={jobs}
                  />
                </MapErrorBoundary>
              </div>
            </CardContent>
          </Card>

          {/* Jobs List Section */}
          <Card className="shadow-none border-0 lg:border">
            <CardHeader className="px-2 py-2 sticky top-0 bg-background z-10">
              <CardTitle className="text-base font-medium">Available Jobs</CardTitle>
            </CardHeader>
            <CardContent className="p-2">
              <div className="h-[460px] overflow-y-auto">
                <JobList
                  center={center}
                  radius={radius}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}