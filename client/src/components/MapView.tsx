import { useEffect, useRef, useState, useCallback, useImperativeHandle, forwardRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { AlertTriangle } from 'lucide-react';

interface Hospital {
  id: number;
  name: string;
  location: { lat: number; lng: number };
}

interface MapViewProps {
  center: { lat: number; lng: number } | null;
  radius: number;
  onCenterChange: (center: { lat: number; lng: number }) => void;
  onZoomChange?: (zoom: number) => void;
  hospitals?: Hospital[];
  jobCount?: number; // Add jobCount prop
}

export interface MapViewHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  nextRegion: () => void; // Added nextRegion
}

// US bounds - adjusted to show just continental US
const US_BOUNDS = [
  [-135, 24.396308], // Southwest coordinates - Extended further west to ensure LA/SF visibility
  [-55, 50]   // Northeast coordinates - Extended even further east to fully show east coast
] as mapboxgl.LngLatBoundsLike;

// Major US cities with their coordinates - will be filtered based on job availability
const MAJOR_CITIES = [
  { name: 'Austin', coords: { lat: 30.2672, lng: -97.7431 } },
  { name: 'Houston', coords: { lat: 29.7604, lng: -95.3698 } },
  { name: 'Rochester', coords: { lat: 44.0121, lng: -92.4802 } },
  { name: 'Chicago', coords: { lat: 41.8781, lng: -87.6298 } },
  { name: 'Nashville', coords: { lat: 36.1627, lng: -86.7816 } },
  { name: 'Cleveland', coords: { lat: 41.4993, lng: -81.6944 } },
  { name: 'Miami', coords: { lat: 25.7617, lng: -80.1918 } },
  { name: 'New York', coords: { lat: 40.7128, lng: -74.0060 } },
  { name: 'Boston', coords: { lat: 42.3601, lng: -71.0589 } },
  { name: 'Portland', coords: { lat: 45.5155, lng: -122.6789 } },
  { name: 'San Francisco', coords: { lat: 37.7749, lng: -122.4194 } },
  { name: 'Seattle', coords: { lat: 47.6062, lng: -122.3321 } },
  { name: 'Los Angeles', coords: { lat: 34.0522, lng: -118.2437 } },
  { name: 'Phoenix', coords: { lat: 33.4484, lng: -112.0740 } },
  { name: 'Denver', coords: { lat: 39.7392, lng: -104.9903 } }
];

const MapView = forwardRef<MapViewHandle, MapViewProps>(
  ({ center, radius, onCenterChange, onZoomChange, hospitals = [], jobCount = 0 }, ref) => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
    const hospitalMarkers = useRef<mapboxgl.Marker[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isInitialized, setIsInitialized] = useState(false);
    const [selectedHospital, setSelectedHospital] = useState<string | null>(null);
    const [citiesWithJobs, setCitiesWithJobs] = useState<typeof MAJOR_CITIES>([]);

    // Keep track of which cities have jobs
    useEffect(() => {
      if (center && hospitals.length > 0) {
        // Find the nearest city to the current center
        const currentCity = MAJOR_CITIES.find(city =>
          Math.abs(city.coords.lat - center.lat) < 0.01 &&
          Math.abs(city.coords.lng - center.lng) < 0.01
        );

        // Check if there are hospitals with jobs near this city
        const hasJobsNearby = hospitals.some(hospital => {
          const distance = calculateDistance(
            center.lat,
            center.lng,
            hospital.location.lat,
            hospital.location.lng
          );
          return distance <= radius;
        });

        if (currentCity && hasJobsNearby) {
          console.log(`Found city with jobs: ${currentCity.name}`);
          setCitiesWithJobs(prev => {
            // Remove duplicates and add the new city
            const existing = prev.filter(c => 
              !(Math.abs(c.coords.lat - currentCity.coords.lat) < 0.01 && 
                Math.abs(c.coords.lng - currentCity.coords.lng) < 0.01)
            );
            return [...existing, currentCity];
          });
        }
      }
    }, [center, hospitals, radius]);

    const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
      const R = 3959; // Earth's radius in miles
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLon = (lon2 - lon1) * Math.PI / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    };

    const calculateZoomLevel = useCallback((radiusMiles: number): number => {
      const radiusInDegrees = radiusMiles / 69;
      const diameter = radiusInDegrees * 2;
      const zoomLevel = Math.max(1.8, Math.min(15, 9.5 - Math.log2(diameter)));
      return zoomLevel;
    }, []);

    const createCircleData = useCallback((center: { lat: number; lng: number }, radiusMiles: number) => {
      try {
        const points = 64;
        const km = radiusMiles * 1.60934;
        const coords = {
          latitude: center.lat,
          longitude: center.lng
        };
        const ret = [];
        const distanceX = km / (111.320 * Math.cos(coords.latitude * Math.PI / 180));
        const distanceY = km / 110.574;

        let theta, x, y;
        for (let i = 0; i < points; i++) {
          theta = (i / points) * (2 * Math.PI);
          x = coords.longitude + distanceX * Math.cos(theta);
          y = coords.latitude + distanceY * Math.sin(theta);
          ret.push([x, y]);
        }
        ret.push(ret[0]); // Close the circle

        return {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [ret]
          },
          properties: {}
        } as GeoJSON.Feature<GeoJSON.Polygon>;
      } catch (err) {
        console.error('Error creating circle data:', err);
        throw new Error('Failed to create search radius visualization');
      }
    }, []);

    const updateHospitalMarkers = useCallback(() => {
      hospitalMarkers.current.forEach(marker => {
        marker.remove();
      });
      hospitalMarkers.current = [];

      if (!map.current) return;

      hospitals.forEach(hospital => {
        const el = document.createElement('div');
        el.className = 'hospital-marker';
        el.innerHTML = `
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#4A90E2"
            stroke-width="2"
          >
            <circle cx="12" cy="12" r="10" stroke="#4A90E2" fill="transparent"/>
            <path d="M12 8v8M8 12h8" stroke="#4A90E2" stroke-linecap="round"/>
          </svg>
        `;
        el.style.display = 'flex';
        el.style.alignItems = 'center';
        el.style.justifyContent = 'center';
        el.style.width = '20px';
        el.style.height = '20px';

        const marker = new mapboxgl.Marker({ element: el })
          .setLngLat([hospital.location.lng, hospital.location.lat])
          .addTo(map.current);

        // Add popup with hospital name
        const popup = new mapboxgl.Popup({ offset: 25 })
          .setHTML(`<h3 style="margin:0;padding:5px;">${hospital.name}</h3>`);

        marker.setPopup(popup);

        hospitalMarkers.current.push(marker);
      });
    }, [hospitals]);

    const updateMapView = useCallback(() => {
      if (!map.current || !circle.current || !isInitialized || !center) return;

      try {
        const circleData = createCircleData(center, radius);
        circle.current.setData(circleData);

        const newZoom = calculateZoomLevel(radius);

        const radiusInDegrees = radius / 69;
        const bounds = [
          [center.lng - radiusInDegrees, center.lat - radiusInDegrees],
          [center.lng + radiusInDegrees, center.lat + radiusInDegrees]
        ] as mapboxgl.LngLatBoundsLike;

        map.current.fitBounds(bounds, {
          padding: { top: 50, bottom: 50, left: 50, right: 50 },
          duration: 1500,
          maxZoom: newZoom
        });
      } catch (err) {
        console.error('Error updating map view:', err);
        setError('Failed to update map visualization');
      }
    }, [center, radius, createCircleData, calculateZoomLevel, isInitialized]);

    const handleZoomIn = useCallback(() => {
      if (!map.current) return;
      const currentZoom = map.current.getZoom();
      map.current.easeTo({
        zoom: Math.min(currentZoom + 1, 15),
        duration: 300
      });
      onZoomChange?.(map.current.getZoom());
    }, [onZoomChange]);

    const handleZoomOut = useCallback(() => {
      if (!map.current) return;
      const currentZoom = map.current.getZoom();
      map.current.easeTo({
        zoom: Math.max(currentZoom - 1, 2.8),
        duration: 300
      });
      onZoomChange?.(map.current.getZoom());
    }, [onZoomChange]);

    const handleNextRegion = useCallback(() => {
      if (citiesWithJobs.length === 0) {
        console.log('No cities with jobs available');
        return;
      }

      // Sort cities from west to east for consistent navigation
      const sortedCities = [...citiesWithJobs].sort((a, b) => a.coords.lng - b.coords.lng);

      const currentCityIndex = sortedCities.findIndex(city =>
        calculateDistance(
          center?.lat!,
          center?.lng!,
          city.coords.lat,
          city.coords.lng
        ) < 10
      );

      console.log(`Current city index: ${currentCityIndex}, Total cities with jobs: ${sortedCities.length}`);

      const nextCityIndex = currentCityIndex === -1 || currentCityIndex === sortedCities.length - 1
        ? 0
        : currentCityIndex + 1;

      const nextCity = sortedCities[nextCityIndex];
      console.log(`Moving from longitude ${center?.lng} to ${nextCity.coords.lng}`);

      onCenterChange(nextCity.coords);
    }, [center, citiesWithJobs, onCenterChange]);

    useEffect(() => {
      if (!mapContainer.current || map.current) return;

      const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
      if (!token) {
        setError('Mapbox access token is missing');
        return;
      }

      try {
        mapboxgl.accessToken = token;

        const mapInstance = new mapboxgl.Map({
          container: mapContainer.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [-85, 39],
          zoom: 2.8,
          dragRotate: false,
          pitchWithRotate: false,
          touchZoomRotate: false,
          pitch: 0,
          bearing: 0,
          minZoom: 2.8,
          maxZoom: 15,
          scrollZoom: true
        });

        mapInstance.once('load', () => {
          mapInstance.fitBounds(US_BOUNDS, {
            padding: 0,
            duration: 0
          });
        });

        const onMapLoad = async () => {
          if (!mapInstance?.loaded()) return;

          try {
            mapInstance.addSource('search-radius', {
              type: 'geojson',
              data: {
                type: 'Feature',
                geometry: {
                  type: 'Polygon',
                  coordinates: [[]]
                },
                properties: {}
              }
            });

            mapInstance.addLayer({
              id: 'search-radius-fill',
              type: 'fill',
              source: 'search-radius',
              paint: {
                'fill-color': '#ff0000',
                'fill-opacity': 0.15,
              },
            });

            mapInstance.addLayer({
              id: 'search-radius-border',
              type: 'line',
              source: 'search-radius',
              paint: {
                'line-color': '#ff0000',
                'line-width': 2,
                'line-opacity': 0.6,
              },
            });

            circle.current = mapInstance.getSource('search-radius') as mapboxgl.GeoJSONSource;
            setIsInitialized(true);
            updateHospitalMarkers();
          } catch (err) {
            console.error('Error setting up map layers:', err);
            setError('Failed to initialize map visualization');
          }
        };

        const onClick = (e: mapboxgl.MapMouseEvent) => {
          try {
            if (!map.current?.loaded()) return;
            const newCenter = { lat: e.lngLat.lat, lng: e.lngLat.lng };
            onCenterChange(newCenter);
          } catch (err) {
            console.error('Error handling map click:', err);
          }
        };

        const onError = (e: mapboxgl.ErrorEvent) => {
          console.error('Mapbox error:', e.error);
          setError('Map encountered an error. Please refresh the page.');
        };

        mapInstance.on('load', onMapLoad);
        mapInstance.on('click', onClick);
        mapInstance.on('error', onError);

        map.current = mapInstance;

        return () => {
          mapInstance?.off('load', onMapLoad);
          mapInstance?.off('click', onClick);
          mapInstance?.off('error', onError);

          hospitalMarkers.current.forEach(marker => marker.remove());

          if (mapInstance?.loaded()) {
            mapInstance.remove();
          }

          map.current = null;
          circle.current = null;
          hospitalMarkers.current = [];
          setIsInitialized(false);
          setSelectedHospital(null);
        };
      } catch (err) {
        console.error('Map initialization error:', err);
        setError('Failed to initialize map. Please refresh the page.');
      }
    }, []);

    useEffect(() => {
      if (center) {
        updateMapView();
      }
    }, [updateMapView, center]);

    useEffect(() => {
      updateHospitalMarkers();
    }, [updateHospitalMarkers, hospitals]);

    useImperativeHandle(ref, () => ({
      zoomIn: handleZoomIn,
      zoomOut: handleZoomOut,
      nextRegion: handleNextRegion
    }));

    if (error) {
      return (
        <div className="w-full h-full rounded-lg bg-destructive/10 flex items-center justify-center">
          <div className="text-center space-y-2 p-4">
            <AlertTriangle className="h-8 w-8 text-destructive mx-auto" />
            <p className="text-sm text-destructive">{error}</p>
          </div>
        </div>
      );
    }

    return (
      <div ref={mapContainer} className="w-full h-full rounded-lg overflow-hidden" />
    );
  }
);

MapView.displayName = "MapView";

export default MapView;