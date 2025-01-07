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
import { DataTable } from "@/components/ui/data-table";
import MapView, { type MapViewHandle } from "@/components/MapView";
import { MapErrorBoundary } from "@/components/MapErrorBoundary";
import JobList from "@/components/JobList";
import JobStats from "@/components/JobStats";
import { NavigationControls, RadiusControl } from "@/components/SearchControls";
import { useLocation } from "@/contexts/LocationContext";
import { useUser } from "@/hooks/use-user";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  Clock,
  DollarSign,
  Briefcase,
  Stethoscope,
  Building,
  MapPin,
  LayoutGrid,
  List,
  Loader2
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

// NYC coordinates
const DEFAULT_CENTER = { lat: 40.7128, lng: -73.9060 };
const DEFAULT_RADIUS = 50;

// Update shift types to match database values
const SHIFT_TYPES = ["all", "day", "night", "swing", "call", "rotating"] as const;

// Ordered list of cities for geographical progression (East to West)
const CITY_COORDINATES = [
  // NYC and surrounding areas
  { name: "New York", lat: 40.7128, lng: -74.0060 },
  { name: "Long Island", lat: 40.7539, lng: -73.7147 },
  { name: "Staten Island", lat: 40.5850, lng: -74.0847 },
  { name: "Bronx", lat: 40.8807, lng: -73.8780 },
  // East Coast Cities
  { name: "Boston", lat: 42.3601, lng: -71.0589 },
  { name: "Philadelphia", lat: 39.9526, lng: -75.1652 },
  { name: "Baltimore", lat: 39.2904, lng: -76.6122 },
  // Southeast
  { name: "Miami", lat: 25.7617, lng: -80.1918 },
  // Midwest & South
  { name: "Cleveland", lat: 41.4993, lng: -81.6944 },
  { name: "Chicago", lat: 41.8781, lng: -87.6298 },
  { name: "Rochester", lat: 44.0121, lng: -92.4802 },
  { name: "Nashville", lat: 36.1627, lng: -86.7816 },
  { name: "Houston", lat: 29.7604, lng: -95.3698 },
  // West
  { name: "Denver", lat: 39.7392, lng: -104.9903 },
  { name: "Seattle", lat: 47.6062, lng: -122.3321 },
  { name: "San Francisco", lat: 37.7749, lng: -122.4194 },
  { name: "Los Angeles", lat: 34.0522, lng: -118.2437 }
];

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function getShiftTypeLabel(type: string) {
  if (type === "all") return "All Shifts";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export default function Home() {
  const { user } = useUser();
  const { center, setCenter, radius, setRadius } = useLocation();
  const [showStats, setShowStats] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'table'>('list');
  const [jobCount, setJobCount] = useState(0);
  const [shiftType, setShiftType] = useState<string>(user?.preferredShiftType || "all");
  const [expandAll, setExpandAll] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState<string>("all");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("all");
  const [availableHospitals, setAvailableHospitals] = useState<Array<{ id: number; name: string }>>([]);
  const [availableSpecialties, setAvailableSpecialties] = useState<string[]>([]);
  const mapRef = useRef<MapViewHandle>(null);

  // Handler functions for JobList callbacks
  const handleHospitalsFound = (hospitals: Array<{ id: number; name: string }>) => {
    setAvailableHospitals(hospitals);
    // Reset selection if current hospital is no longer available
    if (selectedHospital !== "all" && !hospitals.some(h => h.id.toString() === selectedHospital)) {
      setSelectedHospital("all");
    }
  };

  const handleSpecialtiesFound = (specialties: string[]) => {
    setAvailableSpecialties(specialties);
    // Reset selection if current specialty is no longer available
    if (selectedSpecialty !== "all" && !specialties.includes(selectedSpecialty)) {
      setSelectedSpecialty("all");
    }
  };

  // Jobs query with better error handling and loading states
  const { data: jobs = [], isLoading, error } = useQuery({
    queryKey: [center ? `/api/jobs?lat=${center.lat}&lng=${center.lng}&radius=${radius}` : '/api/jobs'],
    enabled: true,
    retry: 3,
    staleTime: 30000,
    onError: (error) => {
      console.error('Error fetching jobs:', error);
    },
  });

  // Add table columns configuration
  const columns = [
    {
      header: "Title",
      accessorKey: "title",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{row.getValue("title")}</span>
            </div>
            {row.original.description && (
              <div className="text-sm text-muted-foreground">{row.original.description}</div>
            )}
          </div>
        );
      },
    },
    {
      header: "Hospital",
      accessorKey: "hospital.name",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Building className="h-4 w-4 text-muted-foreground" />
              <span>{row.original.hospital?.name || 'Unknown Hospital'}</span>
            </div>
            {row.original.hospital?.location && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-3 w-3" />
                <span>
                  {row.original.hospital.location.lat.toFixed(2)}, {row.original.hospital.location.lng.toFixed(2)}
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      header: "Specialty",
      accessorKey: "specialty",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex items-center gap-1">
            <Stethoscope className="h-4 w-4 text-muted-foreground" />
            <Badge variant="outline">{row.getValue("specialty")}</Badge>
          </div>
        );
      },
    },
    {
      header: "Shift",
      accessorKey: "shiftType",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex items-center gap-1">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <Badge variant="secondary">
              {row.getValue("shiftType") || "Not specified"}
            </Badge>
          </div>
        );
      },
    },
    {
      header: "Salary",
      accessorKey: "salary",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex items-center gap-1">
            <DollarSign className="h-4 w-4 text-muted-foreground" />
            <span>${Number(row.getValue("salary")).toLocaleString()}</span>
          </div>
        );
      },
    },
    {
      header: "Duration",
      accessorKey: "duration",
      cell: ({ row }) => {
        if (!row?.original) return null;
        return (
          <div className="flex items-center gap-1">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span>{row.getValue("duration")}</span>
          </div>
        );
      },
    }
  ];

  const hospitalsWithJobs = Array.from(new Set(
    jobs.map((job: any) => job.hospital?.id)
      .filter(Boolean)
  )).map(hospitalId => {
    const hospital = jobs.find((job: any) => job.hospital?.id === hospitalId)?.hospital;
    return {
      id: hospital?.id,
      name: hospital?.name
    };
  }).filter(hospital => hospital.id && hospital.name)
    .sort((a, b) => a.name.localeCompare(b.name));

  // Get unique specialties from jobs
  const specialtiesWithJobs = Array.from(new Set(
    jobs.map((job: any) => job.specialty)
      .filter(Boolean)
  )).sort();

  const handleResetToDefault = () => {
    if (user?.defaultLocation) {
      setCenter({
        lat: user.defaultLocation.lat,
        lng: user.defaultLocation.lng
      });
    } else {
      setCenter(DEFAULT_CENTER);
    }
    setRadius(user?.defaultRadius || DEFAULT_RADIUS);
    setSelectedHospital("all"); // Reset hospital selection
    setSelectedSpecialty("all"); //Reset specialty selection
  };

  const handleCenterChange = (newCenter: { lat: number; lng: number }) => {
    setCenter(newCenter);
    setSelectedHospital("all"); // Reset hospital selection on location change
    setSelectedSpecialty("all"); //Reset specialty selection on location change
  };

  const handleNextRegion = () => {
    if (!center) {
      setCenter(CITY_COORDINATES[0]);
      return;
    }

    // Find current city in the sequence
    const currentCity = CITY_COORDINATES.find(city =>
      Math.abs(city.lat - center.lat) < 0.1 && Math.abs(city.lng - center.lng) < 0.1
    );

    if (!currentCity) {
      // If not at a known city, find the nearest city east of current position
      const nextCity = CITY_COORDINATES.find(city => city.lng < center.lng) || CITY_COORDINATES[0];
      setCenter({ lat: nextCity.lat, lng: nextCity.lng });
    } else {
      // Get current index and move to next city
      const currentIndex = CITY_COORDINATES.findIndex(city => city.name === currentCity.name);
      const nextIndex = (currentIndex + 1) % CITY_COORDINATES.length;
      setCenter({
        lat: CITY_COORDINATES[nextIndex].lat,
        lng: CITY_COORDINATES[nextIndex].lng
      });
    }
  };

  const getLocationName = () => {
    if (!center) return "Select a Location";

    // Find the closest major city
    const closestCity = CITY_COORDINATES.reduce((closest, city) => {
      const distance = calculateDistance(center.lat, center.lng, city.lat, city.lng);
      return distance < closest.distance ? { name: city.name, distance } : closest;
    }, { name: "", distance: Infinity });

    const cityName = closestCity.distance <= 25 ? closestCity.name : 'Selected Area';
    return `Jobs in ${cityName} (${radius} mile radius)`;
  };

  const getSpecialtiesText = () => {
    const specialties = user?.specialties || [];
    if (specialties.length === 0) return "Critical Care, Emergency";
    return specialties.join(", ");
  };

  const toggleStats = () => {
    setShowStats(!showStats);
  };

  // Update jobs count when data changes
  useEffect(() => {
    if (!isLoading && jobs) {
      setJobCount(jobs.length);
    }
  }, [jobs, isLoading]);

  // Reset filters when changing location
  useEffect(() => {
    if (center) {
      setSelectedHospital("all");
      setSelectedSpecialty("all");
    }
  }, [center]);


  if (error) {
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
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Loading jobs...
                      </span>
                    ) : (
                      `${jobCount} Jobs in ${getSpecialtiesText()}`
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setViewMode(viewMode === 'list' ? 'table' : 'list')}
                    className="h-8"
                  >
                    {viewMode === 'list' ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
                  </Button>
                  {viewMode === 'list' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setExpandAll(!expandAll)}
                      className="h-8 w-[110px]"
                    >
                      {expandAll ? "Collapse All" : "Expand All"}
                    </Button>
                  )}
                </div>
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
                    {availableHospitals.map(hospital => (
                      <SelectItem key={hospital.id} value={hospital.id.toString()}>
                        {hospital.name}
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
                    {availableSpecialties.map(specialty => (
                      <SelectItem key={specialty} value={specialty}>
                        {specialty}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={shiftType} onValueChange={setShiftType}>
                  <SelectTrigger className="w-[110px]">
                    <SelectValue placeholder="Select shift type" />
                  </SelectTrigger>
                  <SelectContent>
                    {SHIFT_TYPES.map(type => (
                      <SelectItem key={type} value={type}>
                        {getShiftTypeLabel(type)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="h-[calc(100vh-16rem)] md:h-[calc(100vh-12rem)] overflow-y-auto overscroll-contain mt-4">
                {isLoading ? (
                  <div className="space-y-4">
                    {Array(3).fill(0).map((_, i) => (
                      <div key={i} className="p-4 rounded-lg border">
                        <Skeleton className="h-6 w-3/4 mb-2" />
                        <Skeleton className="h-4 w-1/2 mb-4" />
                        <Skeleton className="h-20 w-full" />
                      </div>
                    ))}
                  </div>
                ) : viewMode === 'list' ? (
                  <JobList
                    lat={center?.lat}
                    lng={center?.lng}
                    radius={radius}
                    specialties={selectedSpecialty === "all" ? (user?.specialties || []) : [selectedSpecialty]}
                    onJobsUpdate={setJobCount}
                    shiftType={shiftType}
                    expandAll={expandAll}
                    hospitalId={selectedHospital === "all" ? undefined : parseInt(selectedHospital)}
                    onHospitalsFound={handleHospitalsFound}
                    onSpecialtiesFound={handleSpecialtiesFound}
                  />
                ) : (
                  <div className="rounded-md border">
                    <DataTable
                      columns={columns}
                      data={jobs}
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Map Section */}
          <Card className="shadow-none border-0 md:border order-1 md:order-2">
            <CardHeader className="px-2 py-2 md:px-4 md:py-3 flex-row justify-between items-center">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-medium">
                  {showStats ? "Job Statistics" : "Job Selection Map"}
                </CardTitle>
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-8 touch-manipulation w-[110px]"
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