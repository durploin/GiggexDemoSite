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
import MapView from "@/components/MapView";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import JobStats from "@/components/JobStats";
import { NavigationControls, RadiusControl } from "@/components/SearchControls";
import { Skeleton } from "@/components/ui/skeleton";

// Keep interfaces simple and match database schema
interface UserShiftType {
  id: number;
  name: string;
  code: string;
  isPrimary: boolean;
}

interface UserProfile {
  id: number;
  username: string;
  email: string;
  fullName: string;
  defaultRadius?: number;
  preferred_city_id?: number;
  specialties?: { id: number; name: string }[];
  shiftTypes?: UserShiftType[];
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

// Update ShiftType interface to match database schema
interface ShiftType {
  id: number;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
  displayOrder: number;
}

export default function Home() {
  const { user } = useUser();
  const { center, setCenter, radius, setRadius } = useLocation();
  const [showStats, setShowStats] = useState(false);
  const [jobCount, setJobCount] = useState(0);
  const [expandAll, setExpandAll] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState<string>("all");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("all");
  const [selectedShiftTypeId, setSelectedShiftTypeId] = useState<string>("all");
  const mapRef = useRef(null);
  const [initialLocationSet, setInitialLocationSet] = useState(false);

  // First fetch cities data
  const { data: cities = [], isLoading: citiesLoading } = useQuery<City[]>({
    queryKey: ['/api/cities'],
    staleTime: 30000,
  });

  // Then fetch user profile  
  const { data: profile, isLoading: profileLoading } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile'],
    enabled: !!user?.id,
  });

  // Set initial location when profile and cities are loaded
  useEffect(() => {
    // Only run this effect once when data is available and location hasn't been set yet
    if (
      !initialLocationSet && 
      !citiesLoading && 
      !profileLoading && 
      profile && 
      cities.length > 0
    ) {
      // Find the preferred city from the cities list
      const preferredCity = profile.preferred_city_id
        ? cities.find(city => city.id === profile.preferred_city_id)
        : null;

      if (preferredCity) {
        console.log('Setting center to preferred city:', preferredCity.name);
        setCenter(preferredCity.location);
        setRadius(profile.defaultRadius || 50);
      } else {
        // If no preferred city is set, default to the first city
        console.log('No preferred city found, defaulting to first city');
        setCenter(cities[0].location);
        setRadius(50);
      }
      
      // Mark that we've set the initial location
      setInitialLocationSet(true);
    }
  }, [
    // Only depend on loading states, data availability, and the initialLocationSet flag
    citiesLoading, 
    profileLoading, 
    profile?.preferred_city_id, 
    profile?.defaultRadius,
    cities.length,
    initialLocationSet
    // Explicitly NOT depending on center, setCenter, radius, or setRadius
  ]);

  const { data: hospitals = [], isLoading: hospitalsLoading } = useQuery<Hospital[]>({
    queryKey: ['/api/hospitals'],
    enabled: true,
    staleTime: 30000,
  });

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

  const handleResetToDefault = () => {
    if (profile?.preferred_city_id && cities.length > 0) {
      const defaultCity = cities.find(city => city.id === profile.preferred_city_id);
      if (defaultCity) {
        setCenter(defaultCity.location);
      }
    } else if (cities.length > 0) {
      setCenter(cities[0].location);
    }
    setRadius(profile?.defaultRadius || 50);
    // Only reset hospital selection, keep specialty and shift type
    setSelectedHospital("all");
  };

  const handleNextRegion = () => {
    if (!cities.length) return;

    if (!center) {
      if (profile?.preferred_city_id) {
        const defaultCity = cities.find(city => city.id === profile.preferred_city_id);
        if (defaultCity) {
          setCenter(defaultCity.location);
          return;
        }
      }
      const sortedCities = [...cities].sort((a, b) => a.location.lng - b.location.lng);
      setCenter(sortedCities[0].location);
      return;
    }

    const sortedCities = [...cities]
      .sort((a, b) => a.location.lng - b.location.lng)
      .filter(city => {
        const hasJobs = hospitals.some(hospital =>
          calculateDistance(
            city.location.lat,
            city.location.lng,
            hospital.location.lat,
            hospital.location.lng
          ) < 10
        );
        return hasJobs;
      });

    const currentCityIndex = sortedCities.findIndex(city =>
      calculateDistance(
        center.lat,
        center.lng,
        city.location.lat,
        city.location.lng
      ) < 10
    );

    const nextCityIndex = currentCityIndex === -1 || currentCityIndex === sortedCities.length - 1
      ? 0
      : currentCityIndex + 1;

    const nextCity = sortedCities[nextCityIndex];
    console.log(`Moving from longitude ${center.lng} to ${nextCity.location.lng}`);

    // Only reset hospital selection when changing location
    setSelectedHospital("all");
    setCenter(nextCity.location);
  };

  // Update the handleShiftTypeChange function
  const handleShiftTypeChange = (value: string) => {
    console.log('Setting shift type:', value);
    setSelectedShiftTypeId(value === 'all' ? 'all' : value);
  };

  const [nearbyHospitals, setNearbyHospitals] = useState<Hospital[]>([]);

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

  // Update the shift types query and dropdown
  const { data: shiftTypes = [], isLoading: isLoadingShiftTypes } = useQuery<ShiftType[]>({
    queryKey: ['/api/shift-types', { userPreferred: true }],
    queryFn: async () => {
      const response = await fetch('/api/shift-types?userPreferred=true');
      if (!response.ok) {
        throw new Error('Failed to fetch shift types');
      }
      return response.json();
    },
    staleTime: 30000,
  });


  if (hospitalsLoading || citiesLoading || profileLoading || isLoadingShiftTypes) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  const getCurrentCity = () => {
    if (!center || !nearbyHospitals.length || !cities.length) return null;

    return cities.find(city =>
      calculateDistance(
        center.lat,
        center.lng,
        city.location.lat,
        city.location.lng
      ) < 10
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
                    {profile?.specialties?.map((specialty) => (
                      <SelectItem key={specialty.id} value={specialty.id.toString()}>
                        {specialty.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={selectedShiftTypeId} onValueChange={handleShiftTypeChange}>
                  <SelectTrigger className="w-[110px]">
                    <SelectValue placeholder="Select shift" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Shifts</SelectItem>
                    {shiftTypes.map((type) => (
                      <SelectItem key={type.id} value={type.id.toString()}>
                        {type.name}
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
                  specialtyId={selectedSpecialty === "all" ? undefined : parseInt(selectedSpecialty)}
                  shift_type_id={selectedShiftTypeId === "all" ? undefined : parseInt(selectedShiftTypeId)}
                  hospital_id={selectedHospital === "all" ? undefined : parseInt(selectedHospital)}
                  expandAll={expandAll}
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
                      onZoomIn={() => {
                        const map = mapRef.current as any;
                        if (map?.zoomIn) map.zoomIn();
                      }}
                      onZoomOut={() => {
                        const map = mapRef.current as any;
                        if (map?.zoomOut) map.zoomOut();
                      }}
                    />
                  </div>
                  <div className="h-[250px] md:h-[400px] touch-manipulation">
                    <MapErrorBoundary>
                      <MapView
                        ref={mapRef}
                        center={center}
                        radius={radius}
                        onCenterChange={(newCenter) => {
                          // Only update if actually changed to prevent infinite loops
                          if (newCenter && 
                              (newCenter.lat !== center?.lat || 
                               newCenter.lng !== center?.lng)) {
                            setCenter(newCenter);
                          }
                        }}
                        onZoomChange={(zoom: number) => {
                          console.log('Zoom changed:', zoom);
                        }}
                        hospitals={hospitals}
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
                <div className="h-[250px] md:h-[400px] overflow-y-auto">
                  <JobStats 
                    lat={center?.lat}
                    lng={center?.lng}
                    radius={radius}
                    specialtyId={selectedSpecialty === "all" ? undefined : parseInt(selectedSpecialty)}
                    shift_type_id={selectedShiftTypeId === "all" ? undefined : parseInt(selectedShiftTypeId)}
                    hospital_id={selectedHospital === "all" ? undefined : parseInt(selectedHospital)}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}