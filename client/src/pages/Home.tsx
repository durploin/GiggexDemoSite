import { useState } from "react";
import { Card } from "@/components/ui/card";
import MapView from "@/components/MapView";
import JobList from "@/components/JobList";
import SearchControls from "@/components/SearchControls";

export default function Home() {
  const [radius, setRadius] = useState(50);
  const [center, setCenter] = useState({ lat: 40.7128, lng: -74.0060 });

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary/10 py-6">
        <div className="container">
          <h1 className="text-3xl font-bold text-primary">Travel Nurse Jobs</h1>
          <p className="text-muted-foreground mt-2">Find your next nursing assignment</p>
        </div>
      </header>

      <main className="container py-6">
        <div className="grid lg:grid-cols-[1fr_400px] gap-6">
          <Card className="p-4 h-[600px]">
            <MapView
              center={center}
              radius={radius}
              onCenterChange={setCenter}
            />
          </Card>

          <div className="space-y-6">
            <SearchControls
              radius={radius}
              onRadiusChange={setRadius}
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
