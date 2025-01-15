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
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import JobList from "@/components/JobList";
import MapView, { type MapViewHandle } from "@/components/MapView";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import JobStats from "@/components/JobStats";
import { NavigationControls, RadiusControl } from "@/components/SearchControls";
import { Skeleton } from "@/components/ui/skeleton";

interface UserSpecialty {
  id: number;
  name: string;
}

interface Hospital {
  id: number;
  name: string;
  distance: number | null;
  location: { lat: number; lng: number };
}

export default function Home() {
  const { user } = useUser();
  const { center, setCenter, radius, setRadius } = useLocation();
  const [showStats, setShowStats] = useState(false);
  const [jobCount, setJobCount] = useState(0);
  const [shiftType, setShiftType] = useState<string>("all");
  const [expandAll, setExpandAll] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState<string>("all");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("all");
  const mapRef = useRef<MapViewHandle>(null);

  // Fetch hospitals with their locations
  const { data: hospitals = [] } = useQuery<Hospital[]>({
    queryKey: ['/api/hospitals'],
    enabled: true,
    staleTime: 30000,
  });

  // Get nearest hospital based on coordinates to determine region
  const determineRegion = (coords: { lat: number; lng: number }) => {
    if (!coords || !hospitals.length) return undefined;

    // Find the nearest hospital to determine the region
    let nearestHospital = hospitals[0];
    let minDistance = calculateDistance(
      coords.lat,
      coords.lng,
      nearestHospital.location.lat,
      nearestHospital.location.lng
    );

    hospitals.forEach(hospital => {
      const distance = calculateDistance(
        coords.lat,
        coords.lng,
        hospital.location.lat,
        hospital.location.lng
      );
      if (distance < minDistance) {
        minDistance = distance;
        nearestHospital = hospital;
      }
    });

    return nearestHospital.name;
  };

  // Get current region based on center coordinates
  const currentRegion = center ? determineRegion(center) : undefined;

  // Update hospitals query to use region and keep all hospitals
  const { data: hospitalsData = [] } = useQuery<Hospital[]>({
    queryKey: ['/api/hospitals'],
    enabled: true, // Always fetch all hospitals
    staleTime: 30000,
  });


  // Filter hospitals based on region for display
  const filteredHospitals = hospitalsData.filter(hospital => {
    if (!currentRegion || !hospital.location) return true;
    //This section is unchanged because it's using the database data for comparison
    const coords = CITY_COORDINATES.find(c => c.name === currentRegion)?.location;
    return coords && Math.abs(hospital.location.lat - coords.lat) < 0.1 &&
           Math.abs(hospital.location.lng - coords.lng) < 0.1;
  });

  // Handler function for JobList callbacks
  const handleHospitalsFound = (hospitals: Array<{ id: number; name: string; distance: number }>) => {
    // This function no longer needs to update availableHospitals since we're using the hospitals query directly
    console.log('Available hospitals updated:', hospitals);
  };

  // Fetch user's profile from profile endpoint with specialties
  const { data: userProfile } = useQuery({
    queryKey: ['/api/user/profile'],
    enabled: !!user?.id,
    staleTime: 0,
  });

  // Update initial preferences when user profile loads
  useEffect(() => {
    if (userProfile) {
      if (userProfile.preferredShiftType) {
        setShiftType(userProfile.preferredShiftType);
      }

      if (userProfile.defaultLocationName) {
        const city = CITY_COORDINATES.find(
          city => city.name === userProfile.defaultLocationName
        );
        if (city) {
          setCenter({ lat: city.lat, lng: city.lng });
        }
      }

      if (userProfile.defaultRadius) {
        setRadius(userProfile.defaultRadius);
      }

      setSelectedSpecialty("all");
    }
  }, [userProfile, setCenter, setRadius]);

  // Update jobs query to use region
  const { data: jobs = [], isLoading: jobsLoading, error: jobsError } = useQuery({
    queryKey: [
      currentRegion
        ? `/api/jobs?region=${encodeURIComponent(currentRegion)}${
            selectedSpecialty !== "all" ? `&specialty=${encodeURIComponent(selectedSpecialty)}` : ''
          }${
            selectedHospital !== "all" ? `&hospitalId=${selectedHospital}` : ''
          }`
        : '/api/jobs'
    ],
    enabled: true,
    retry: 3,
    staleTime: 30000
  });


  // Update jobs count when data changes
  useEffect(() => {
    if (!jobsLoading && jobs) {
      setJobCount(jobs.length);
    }
  }, [jobs, jobsLoading]);

  const handleResetToDefault = () => {
    if (userProfile?.defaultLocation) {
      setCenter({
        lat: userProfile.defaultLocation.lat,
        lng: userProfile.defaultLocation.lng
      });
    } else {
      setCenter({ lat: 40.7128, lng: -74.006 });
    }
    setRadius(userProfile?.defaultRadius || 50);
    setSelectedHospital("all");
    setSelectedSpecialty("all");
  };

  const handleCenterChange = (newCenter: { lat: number; lng: number }) => {
    setCenter(newCenter);
  };

  const getLocationName = () => {
    if (!center) return "Select a Location";

    // Find the closest city based on coordinates
    const currentCity = CITY_COORDINATES.find(city =>
      Math.abs(city.lat - center.lat) < 0.1 && Math.abs(city.lng - center.lng) < 0.1
    );

    return currentCity
      ? `Jobs in ${currentCity.name} (${radius} mile radius)`
      : `Jobs in Selected Area (${radius} mile radius)`;
  };

  const toggleStats = () => {
    setShowStats(!showStats);
  };

  const handleNextRegion = () => {
    if (!center) {
      setCenter(CITY_COORDINATES[0].location);
      return;
    }

    const currentCity = CITY_COORDINATES.find(city =>
      Math.abs(city.location.lat - center.lat) < 0.1 && Math.abs(city.location.lng - center.lng) < 0.1
    );

    if (!currentCity) {
      const nextCity = CITY_COORDINATES.find(city => city.location.lng < center.lng) || CITY_COORDINATES[0];
      setCenter({ lat: nextCity.location.lat, lng: nextCity.location.lng });
    } else {
      const currentIndex = CITY_COORDINATES.findIndex(city => city.name === currentCity.name);
      const nextIndex = (currentIndex + 1) % CITY_COORDINATES.length;
      setCenter({
        lat: CITY_COORDINATES[nextIndex].location.lat,
        lng: CITY_COORDINATES[nextIndex].location.lng
      });
    }
  };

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
  }

  const deg2rad = (deg: number): number => {
    return deg * (Math.PI / 180);
  }

  if (jobsError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="pt-6">
            <p className="text-center text-destructive">
              Error loading jobs. Please try again later.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <main>
        <div className="grid md:grid-cols-2 gap-2 p-2 md:gap-4 md:p-4">
          {/* Jobs List Section */}
          <Card className="shadow-none border-0 md:border order-2 md:order-1">
            <CardHeader className="px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-medium mb-0">
                    {getLocationName()}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground -mt-1">
                    {jobsLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Loading jobs...
                      </span>
                    ) : (
                      `${jobCount} Jobs Available`
                    )}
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
                    {hospitalsData.map(hospital => {
                      // Find if hospital is in current region for distance display
                      const isInRegion = filteredHospitals.some(h => h.id === hospital.id);
                      const distance = isInRegion && center && hospital.location ? 
                        calculateDistance(
                          center.lat,
                          center.lng,
                          hospital.location.lat,
                          hospital.location.lng
                        ) : null;

                      return (
                        <SelectItem key={hospital.id} value={hospital.id.toString()}>
                          {hospital.name} {distance !== null ? `(${Math.round(distance)}mi)` : ''}
                        </SelectItem>
                      );
                    })}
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

                <Select value={shiftType} onValueChange={setShiftType}>
                  <SelectTrigger className="w-[110px]">
                    <SelectValue placeholder="Select shift type" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(SHIFT_TYPES).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="h-[calc(100vh-16rem)] md:h-[calc(100vh-12rem)] overflow-y-auto overscroll-contain mt-4">
                {jobsLoading ? (
                  <div className="space-y-4">
                    {Array(3).fill(0).map((_, i) => (
                      <div key={i} className="p-4 rounded-lg border">
                        <Skeleton className="h-6 w-3/4 mb-2" />
                        <Skeleton className="h-4 w-1/2 mb-4" />
                        <Skeleton className="h-20 w-full" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <JobList
                    lat={center?.lat}
                    lng={center?.lng}
                    radius={radius}
                    specialties={selectedSpecialty === "all" ? ["all"] : [selectedSpecialty]}
                    shiftType={shiftType}
                    expandAll={expandAll}
                    hospitalId={selectedHospital === "all" ? undefined : parseInt(selectedHospital)}
                    onHospitalsFound={handleHospitalsFound}
                    onJobsUpdate={setJobCount}
                  />
                )}
              </div>
            </CardContent>
          </Card>

          {/* Map Section */}
          <Card className="shadow-none border-0 md:border order-1 md:order-2">
            <CardHeader className="px-2 py-2 md:px-4 md:py-3">
              <div className="w-full px-2 flex items-center justify-between">
                <CardTitle className="text-base font-medium">
                  {showStats ? "Job Statistics" : "Job Selection Map"}
                </CardTitle>
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-8 px-3 touch-manipulation"
                  onClick={toggleStats}
                >
                  {showStats ? "Show Map" : "Show Stats"}
                </Button>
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
                      <MapView
                        ref={mapRef}
                        center={center}
                        radius={radius}
                        onCenterChange={handleCenterChange}
                      />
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

// Update shift types to match database values
const SHIFT_TYPES = {
  "all": "All Types",
  "day": "Day",
  "night": "Night",
  "on_call": "Call",
  "rotating": "Rotating",
  "swing": "Swing"
} as const;

const CITY_COORDINATES = [
  // NYC and surrounding areas
  { name: "New York", location: { lat: 40.7128, lng: -74.0060 } },
  { name: "Long Island", location: { lat: 40.7539, lng: -73.7147 } },
  { name: "Staten Island", location: { lat: 40.5850, lng: -74.0847 } },
  { name: "Bronx", location: { lat: 40.8807, lng: -73.8780 } },
  // East Coast Cities
  { name: "Boston", location: { lat: 42.3601, lng: -71.0589 } },
  { name: "Philadelphia", location: { lat: 39.9526, lng: -75.1652 } },
  { name: "Baltimore", location: { lat: 39.2904, lng: -76.6122 } },
  // Southeast
  { name: "Miami", location: { lat: 25.7617, lng: -80.1918 } },
  // Midwest & South
  { name: "Cleveland", location: { lat: 41.4993, lng: -81.6944 } },
  { name: "Chicago", location: { lat: 41.8781, lng: -87.6298 } },
  { name: "Rochester", location: { lat: 44.0121, lng: -92.4802 } },
  { name: "Nashville", location: { lat: 36.1627, lng: -86.7816 } },
  { name: "Houston", location: { lat: 29.7604, lng: -95.3698 } },
  // West
  { name: "Denver", location: { lat: 39.7392, lng: -104.9903 } },
  { name: "Seattle", location: { lat: 47.6062, lng: -122.3321 } },
  { name: "San Francisco", location: { lat: 37.7749, lng: -122.4194 } },
  { name: "Los Angeles", location: { lat: 34.0522, lng: -118.2437 } }
];