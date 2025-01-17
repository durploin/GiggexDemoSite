import { useState, useRef, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useLocation } from "@/contexts/LocationContext";
import { useUser } from "@/hooks/use-user";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, View, Map } from "lucide-react";
import JobList from "@/components/JobList";
import MapView, { type MapViewHandle } from "@/components/MapView";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import JobStats from "@/components/JobStats";
import { NavigationControls, RadiusControl } from "@/components/SearchControls";
import { Skeleton } from "@/components/ui/skeleton";
import type { ShiftTypeDetail } from "@/lib/types";
import MapPreview3D from '@/components/MapPreview3D';

interface UserSpecialty {
  id: number;
  name: string;
}

interface Hospital {
  id: number;
  name: string;
  distance?: number;
  location: { lat: number; lng: number };
}

interface City {
  id: number;
  name: string;
  location: { lat: number; lng: number };
}

const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 3959; // Radius of the earth in miles
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in miles
};

const deg2rad = (deg: number): number => {
  return deg * (Math.PI / 180);
};

export default function Home() {
  const { user } = useUser();
  const { center, setCenter, radius, setRadius } = useLocation();
  const [showStats, setShowStats] = useState(false);
  const [jobCount, setJobCount] = useState(0);
  const [expandAll, setExpandAll] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState<string>("all");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("all");
  const [nearbyHospitals, setNearbyHospitals] = useState<Hospital[]>([]);
  const mapRef = useRef<MapViewHandle>(null);
  const [selectedShiftTypeId, setSelectedShiftTypeId] = useState<string>("all");
  const queryClient = useQueryClient();
  const [mapMode, setMapMode] = useState<'2d' | '3d'>('2d');

  const handleCenterChange = (newCenter: { lat: number; lng: number }) => {
    setCenter(newCenter);
  };

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ['/api/cities'],
    staleTime: 30000,
  });

  const { data: hospitals = [], isLoading: hospitalsLoading } = useQuery<Hospital[]>({
    queryKey: ['/api/hospitals'],
    enabled: true,
    staleTime: 30000,
  });

  const { data: userProfile } = useQuery({
    queryKey: ['/api/user/profile'],
    enabled: !!user?.id,
    staleTime: 0,
  });

  const { data: shiftTypes = [] } = useQuery<ShiftTypeDetail[]>({
    queryKey: ['/api/shift-types'],
    staleTime: 30000,
  });


  useEffect(() => {
    if (center && hospitals.length > 0) {
      const hospitalsWithDistance = hospitals.map(hospital => ({
        ...hospital,
        distance: calculateDistance(
          center.lat,
          center.lng,
          hospital.location.lat,
          hospital.location.lng
        )
      })).filter(hospital => hospital.distance <= radius)
        .sort((a, b) => (a.distance || 0) - (b.distance || 0));

      setNearbyHospitals(hospitalsWithDistance);
    } else {
      setNearbyHospitals([]);
    }
  }, [center, radius, hospitals]);

  useEffect(() => {
    if (userProfile) {
      if (userProfile.preferredShiftType) {
        setSelectedShiftTypeId(userProfile.preferredShiftType);
      }

      if (userProfile.defaultLocationName) {
        const hospital = hospitals.find(h => h.name === userProfile.defaultLocationName);
        if (hospital) {
          setCenter(hospital.location);
        }
      }

      if (userProfile.defaultRadius) {
        setRadius(userProfile.defaultRadius);
      }

      setSelectedSpecialty("all");
    }
  }, [userProfile, hospitals, setCenter, setRadius]);

  const handleResetToDefault = () => {
    if (userProfile?.defaultLocation) {
      setCenter(userProfile.defaultLocation);
    } else if (hospitals.length > 0) {
      setCenter(hospitals[0].location);
    }
    setRadius(userProfile?.defaultRadius || 50);
    setSelectedHospital("all");
    setSelectedSpecialty("all");
  };

  const getCurrentCity = () => {
    if (!center || !nearbyHospitals.length || !cities.length) return null;

    // Find the city closest to the current center
    return cities.find(city =>
      calculateDistance(
        center.lat,
        center.lng,
        city.location.lat,
        city.location.lng
      ) < 10 // Within 10 miles of city center
    );
  };

  const getLocationName = () => {
    if (!center) return "Select a Location";

    const currentCity = getCurrentCity();
    return currentCity
      ? `Jobs near ${currentCity.name} (${radius} mile radius)`
      : `Jobs in Selected Area (${radius} mile radius)`;
  };

  const toggleStats = () => {
    setShowStats(!showStats);
  };

  const handleNextRegion = () => {
    if (!cities.length) return;

    if (!center) {
      // Start with user's default location if available
      if (userProfile?.defaultLocationName) {
        const defaultCity = cities.find(city =>
          calculateDistance(
            city.location.lat,
            city.location.lng,
            userProfile.defaultLocation.lat,
            userProfile.defaultLocation.lng
          ) < 10
        );
        if (defaultCity) {
          setCenter(defaultCity.location);
          return;
        }
      }
      // Otherwise start with the easternmost city
      const sortedCities = [...cities].sort((a, b) => a.location.lng - b.location.lng);
      setCenter(sortedCities[0].location);
      return;
    }

    // Sort cities by longitude (east to west)
    const sortedCities = [...cities].sort((a, b) => a.location.lng - b.location.lng);

    // Find current city index
    const currentCityIndex = sortedCities.findIndex(city =>
      calculateDistance(
        center.lat,
        center.lng,
        city.location.lat,
        city.location.lng
      ) < 10
    );

    // If current city not found or at westernmost city, wrap to easternmost
    const nextCityIndex = currentCityIndex === -1 || currentCityIndex === sortedCities.length - 1
      ? 0
      : currentCityIndex + 1;

    const nextCity = sortedCities[nextCityIndex];
    console.log(`Moving from longitude ${center.lng} to ${nextCity.location.lng}`);

    // Reset all filters when changing regions
    setSelectedHospital("all");
    setSelectedSpecialty("all");
    setCenter(nextCity.location);
  };

  const handleShiftTypeChange = (value: string) => {
    setSelectedShiftTypeId(value);
    queryClient.invalidateQueries({ queryKey: ['/api/jobs'] });
  };

  if (hospitalsLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <main>
        <div className="grid md:grid-cols-2 gap-2 p-2 md:gap-4 md:p-4">
          <Card className="shadow-none border-0 md:border order-2 md:order-1">
            <CardHeader className="px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-medium mb-0">
                    {getLocationName()}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground -mt-1">
                    {jobCount} Jobs Available
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setExpandAll(!expandAll)}
                  className="h-8 w-[110px]"
                >
                  {expandAll ? "Collapse All" : "Expand All"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <div className="flex gap-2 mt-2">
                <Select value={selectedHospital} onValueChange={setSelectedHospital}>
                  <SelectTrigger className="w-[280px]">
                    <SelectValue placeholder="Select hospital" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Hospitals</SelectItem>
                    {nearbyHospitals.map(hospital => (
                      <SelectItem key={hospital.id} value={hospital.id.toString()}>
                        {hospital.name} ({Math.round(hospital.distance || 0)}mi)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={selectedSpecialty} onValueChange={setSelectedSpecialty}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select specialty" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Specialties</SelectItem>
                    {userProfile?.specialties?.map((specialty: UserSpecialty) => (
                      <SelectItem key={specialty.id} value={specialty.name}>
                        {specialty.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={selectedShiftTypeId} onValueChange={handleShiftTypeChange}>
                  <SelectTrigger className="w-[110px]">
                    <SelectValue placeholder="Select shift type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Shifts</SelectItem>
                    {shiftTypes.map((shiftType) => (
                      <SelectItem key={shiftType.id} value={shiftType.id.toString()}>
                        {shiftType.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="h-[calc(100vh-16rem)] md:h-[calc(100vh-12rem)] overflow-y-auto overscroll-contain mt-4">
                <JobList
                  lat={center?.lat}
                  lng={center?.lng}
                  radius={radius}
                  specialties={selectedSpecialty === "all" ? undefined : [selectedSpecialty]}
                  shiftTypeId={selectedShiftTypeId === "all" ? undefined : parseInt(selectedShiftTypeId)}
                  expandAll={expandAll}
                  hospitalId={selectedHospital === "all" ? undefined : parseInt(selectedHospital)}
                  onJobsUpdate={setJobCount}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-none border-0 md:border order-1 md:order-2">
            <CardHeader className="px-2 py-2 md:px-4 md:py-3">
              <div className="w-full px-2 flex items-center justify-between">
                <CardTitle className="text-base font-medium">
                  {showStats ? "Job Statistics" : "Job Selection Map"}
                </CardTitle>
                <div className="flex gap-2">
                  {!showStats && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-3 touch-manipulation"
                      onClick={() => setMapMode(mode => mode === '2d' ? '3d' : '2d')}
                    >
                      {mapMode === '2d' ? <View className="h-4 w-4" /> : <Map className="h-4 w-4" />}
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-8 px-3 touch-manipulation"
                    onClick={toggleStats}
                  >
                    {showStats ? "Show Map" : "Show Stats"}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 p-2 md:p-4">
              {!showStats && (
                <>
                  <div className="flex justify-between gap-2 w-full px-2">
                    <NavigationControls
                      onResetLocation={handleResetToDefault}
                      onNextRegion={handleNextRegion}
                      onZoomIn={() => mapRef.current?.zoomIn()}
                      onZoomOut={() => mapRef.current?.zoomOut()}
                    />
                  </div>
                  <div className="h-[250px] md:h-[400px] touch-manipulation">
                    <MapErrorBoundary>
                      {mapMode === '2d' ? (
                        <MapView
                          ref={mapRef}
                          center={center}
                          radius={radius}
                          onCenterChange={handleCenterChange}
                          onZoomChange={(zoom: number) => {
                            console.log('Zoom changed:', zoom);
                          }}
                          hospitals={hospitals}
                        />
                      ) : (
                        <MapPreview3D
                          center={center}
                          hospitals={hospitals}
                        />
                      )}
                    </MapErrorBoundary>
                  </div>
                  <RadiusControl
                    radius={radius}
                    onRadiusChange={setRadius}
                  />
                </>
              )}
              {showStats && (
                <div className="h-[250px] md:h-[400px]">
                  <JobStats />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}