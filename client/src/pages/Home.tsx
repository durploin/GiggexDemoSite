import { useState } from "react";
import { Card } from "@/components/ui/card";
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
      <header className="bg-primary/10 py-6">
        <div className="container">
          <h1 className="text-3xl font-bold text-primary">Travel Nurse Jobs</h1>
          <p className="text-muted-foreground mt-2">
            Showing jobs within {radius} miles of selected location
          </p>
        </div>
      </header>

      <main className="container py-6">
        <div className="grid lg:grid-cols-[1fr_400px] gap-6">
          <Card className="p-4 h-[600px]">
            <MapErrorBoundary>
              <MapView
                center={center}
                radius={radius}
                onCenterChange={setCenter}
              />
            </MapErrorBoundary>
          </Card>

          <div className="space-y-6">
            <SearchControls
              radius={radius}
              onRadiusChange={setRadius}
              onResetLocation={() => setCenter(DEFAULT_CENTER)}
            />
            <JobList
              center={center}
              radius={radius}
            />
          </div>
        </div>
      </main>
    </div>
  );
}