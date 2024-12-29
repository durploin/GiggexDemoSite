import { useEffect, useRef, useState, useCallback, useImperativeHandle, forwardRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface MapViewProps {
  center: { lat: number; lng: number } | null;
  radius: number;
  onCenterChange: (center: { lat: number; lng: number }) => void;
  onZoomChange?: (zoom: number) => void;
}

export interface MapViewHandle {
  zoomIn: () => void;
  zoomOut: () => void;
}

// US bounds for initial view
const US_BOUNDS = [
  [-135, 24.396308], // Southwest coordinates
  [-55, 49]   // Northeast coordinates
] as mapboxgl.LngLatBoundsLike;

const MapView = forwardRef<MapViewHandle, MapViewProps>(
  ({ center, radius, onCenterChange, onZoomChange }, ref) => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
    const cityMarkers = useRef<mapboxgl.Marker[]>([]);
    const hospitalMarkers = useRef<mapboxgl.Marker[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isInitialized, setIsInitialized] = useState(false);

    // Calculate zoom level based on radius
    const calculateZoomLevel = useCallback((radiusMiles: number): number => {
      const radiusInDegrees = radiusMiles / 69;
      const diameter = radiusInDegrees * 2;
      return Math.max(1.8, Math.min(15, 9.5 - Math.log2(diameter)));
    }, []);

    // Create circle data for visualization
    const createCircleData = useCallback((center: { lat: number; lng: number }, radiusMiles: number) => {
      try {
        const points = 64;
        const km = radiusMiles * 1.60934;
        const coords = {
          latitude: center.lat,
          longitude: center.lng
        };
        const ret = [];
        const distanceX = km/(111.320*Math.cos(coords.latitude*Math.PI/180));
        const distanceY = km/110.574;

        let theta, x, y;
        for(let i=0; i<points; i++) {
          theta = (i/points)*(2*Math.PI);
          x = coords.longitude + distanceX*Math.cos(theta);
          y = coords.latitude + distanceY*Math.sin(theta);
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

    // Update map view when center or radius changes
    const updateMapView = useCallback(() => {
      if (!map.current || !circle.current || !isInitialized || !center) return;

      try {
        // Clear existing hospital markers
        hospitalMarkers.current.forEach(marker => marker.remove());
        hospitalMarkers.current = [];

        // Update circle
        const circleData = createCircleData(center, radius);
        circle.current.setData(circleData);

        // Calculate zoom and bounds
        const newZoom = calculateZoomLevel(radius);
        const radiusInDegrees = radius / 69;
        const bounds = [
          [center.lng - radiusInDegrees, center.lat - radiusInDegrees],
          [center.lng + radiusInDegrees, center.lat + radiusInDegrees]
        ] as mapboxgl.LngLatBoundsLike;

        // Animate to new view
        map.current.fitBounds(bounds, {
          padding: { top: 50, bottom: 50, left: 50, right: 50 },
          duration: 1500,
          maxZoom: newZoom
        });

        // Add hospital markers within radius
        HOSPITALS.forEach(hospital => {
          const distance = calculateDistance(
            center.lat,
            center.lng,
            hospital.coordinates.lat,
            hospital.coordinates.lng
          );

          if (distance <= radius) {
            const el = document.createElement('div');
            el.className = 'hospital-marker';
            el.style.backgroundColor = '#4A90E2';
            el.style.width = '12px';
            el.style.height = '12px';
            el.style.borderRadius = '50%';
            el.style.border = '2px solid white';
            el.style.boxShadow = '0 0 2px rgba(0,0,0,0.3)';

            const marker = new mapboxgl.Marker({ element: el })
              .setLngLat([hospital.coordinates.lng, hospital.coordinates.lat])
              .addTo(map.current);

            hospitalMarkers.current.push(marker);
          }
        });
      } catch (err) {
        console.error('Error updating map view:', err);
        setError('Failed to update map visualization');
      }
    }, [center, radius, createCircleData, calculateZoomLevel, isInitialized]);

    // Initialize map
    useEffect(() => {
      if (!mapContainer.current || map.current) return;

      try {
        const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
        if (!token) {
          setError('Mapbox access token is missing');
          return;
        }

        mapboxgl.accessToken = token;

        // Create map instance
        const mapInstance = new mapboxgl.Map({
          container: mapContainer.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          bounds: US_BOUNDS,
          fitBoundsOptions: {
            padding: 20,
            duration: 0
          },
          dragRotate: false,
          pitchWithRotate: false,
          touchZoomRotate: true,
          touchPitch: false,
          pitch: 0,
          bearing: 0,
          minZoom: 2.8,
          maxZoom: 15,
        });

        // Initialize all map resources at once
        mapInstance.once('load', () => {
          // Add circle source and layers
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

          // Add city markers
          cityMarkers.current = CITIES.map(city => {
            const el = document.createElement('div');
            el.className = 'city-marker';
            el.style.width = '14px';
            el.style.height = '14px';
            el.style.backgroundImage = 'url("data:image/svg+xml,%3Csvg width=\'14\' height=\'14\' viewBox=\'0 0 24 24\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M12 0c-4.198 0-8 3.403-8 7.602 0 4.198 3.469 9.21 8 16.398 4.531-7.188 8-12.2 8-16.398 0-4.199-3.801-7.602-8-7.602zm0 11c-1.657 0-3-1.343-3-3s1.343-3 3-3 3 1.343 3 3-1.343 3-3 3z\' fill=\'%23FF0000\'/%3E%3C/svg%3E")';
            el.style.backgroundSize = 'contain';
            el.style.cursor = 'pointer';

            const marker = new mapboxgl.Marker({ element: el })
              .setLngLat([city.coordinates.lng, city.coordinates.lat])
              .addTo(mapInstance);

            el.addEventListener('click', () => {
              onCenterChange(city.coordinates);
            });

            return marker;
          });

          setIsInitialized(true);
        });

        // Handle map clicks
        mapInstance.on('click', (e: mapboxgl.MapMouseEvent) => {
          if (!mapInstance?.loaded()) return;
          const newCenter = { lat: e.lngLat.lat, lng: e.lngLat.lng };
          onCenterChange(newCenter);
        });

        map.current = mapInstance;

        return () => {
          cityMarkers.current.forEach(marker => marker.remove());
          hospitalMarkers.current.forEach(marker => marker.remove());
          mapInstance?.remove();
          map.current = null;
          circle.current = null;
          cityMarkers.current = [];
          hospitalMarkers.current = [];
          setIsInitialized(false);
        };
      } catch (err) {
        console.error('Map initialization error:', err);
        setError('Failed to initialize map. Please refresh the page.');
      }
    }, [onCenterChange]);

    // Update view when center changes
    useEffect(() => {
      if (center && isInitialized) {
        updateMapView();
      }
    }, [updateMapView, center, isInitialized]);

    // Zoom controls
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

    // Helper function to calculate distance
    function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
      const R = 3959; // Earth's radius in miles
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLon = (lon2 - lon1) * Math.PI / 180;
      const a =
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon/2) * Math.sin(dLon/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      return R * c;
    }

    useImperativeHandle(ref, () => ({
      zoomIn: handleZoomIn,
      zoomOut: handleZoomOut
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

    if (!isInitialized) {
      return (
        <div className="w-full h-full rounded-lg bg-background flex items-center justify-center">
          <div className="text-center space-y-2">
            <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
            <p className="text-sm text-muted-foreground">Loading map...</p>
          </div>
        </div>
      );
    }

    return (
      <div ref={mapContainer} className="w-full h-full rounded-lg overflow-hidden touch-manipulation" />
    );
  }
);

MapView.displayName = "MapView";

export default MapView;

// Data moved to the bottom for cleaner code organization
const CITIES = [
  {
    name: "New York",
    coordinates: { lat: 40.7128, lng: -74.0060 }
  },
  {
    name: "Boston",
    coordinates: { lat: 42.3601, lng: -71.0589 }
  },
  {
    name: "Chicago",
    coordinates: { lat: 41.8781, lng: -87.6298 }
  },
  {
    name: "Los Angeles",
    coordinates: { lat: 34.0522, lng: -118.2437 }
  },
  {
    name: "San Francisco",
    coordinates: { lat: 37.7749, lng: -122.4194 }
  },
  {
    name: "Miami",
    coordinates: { lat: 25.7617, lng: -80.1918 }
  },
  {
    name: "Houston",
    coordinates: { lat: 29.7604, lng: -95.3698 }
  },
  {
    name: "Seattle",
    coordinates: { lat: 47.6062, lng: -122.3321 }
  },
  {
    name: "Denver",
    coordinates: { lat: 39.7392, lng: -104.9903 }
  },
  {
    name: "Philadelphia",
    coordinates: { lat: 39.9526, lng: -75.1652 }
  }
];

const HOSPITALS = [
  // Major hospitals in each city
  {
    name: "Mount Sinai Hospital",
    coordinates: { lat: 40.7900, lng: -73.9527 }
  },
  {
    name: "Massachusetts General Hospital",
    coordinates: { lat: 42.3626, lng: -71.0686 }
  },
  {
    name: "Northwestern Memorial Hospital",
    coordinates: { lat: 41.8946, lng: -87.6205 }
  },
  {
    name: "Cedars-Sinai Medical Center",
    coordinates: { lat: 34.0758, lng: -118.3804 }
  },
  {
    name: "UCSF Medical Center",
    coordinates: { lat: 37.7629, lng: -122.4577 }
  },
  {
    name: "Jackson Memorial Hospital",
    coordinates: { lat: 25.7917, lng: -80.2127 }
  },
  {
    name: "Houston Methodist Hospital",
    coordinates: { lat: 29.7070, lng: -95.4008 }
  },
  {
    name: "Harborview Medical Center",
    coordinates: { lat: 47.6037, lng: -122.3215 }
  },
  {
    name: "Denver Health Medical Center",
    coordinates: { lat: 39.7274, lng: -104.9903 }
  },
  {
    name: "Hospital of the University of Pennsylvania",
    coordinates: { lat: 39.9496, lng: -75.1927 }
  }
];