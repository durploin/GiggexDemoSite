import { useEffect, useRef, useState, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { AlertTriangle } from 'lucide-react';

interface MapViewProps {
  center: { lat: number; lng: number };
  radius: number;
  onCenterChange: (center: { lat: number; lng: number }) => void;
}

const US_BOUNDS = [
  [-125.0011, 24.9493], // Southwest coordinates
  [-66.9326, 49.5904]   // Northeast coordinates
] as mapboxgl.LngLatBoundsLike;

// Major cities with their hospitals
const CITIES = [
  {
    name: "New York",
    coordinates: { lat: 40.7128, lng: -73.9060 },
    hospitals: [
      {
        name: "Mount Sinai Hospital",
        coordinates: { lat: 40.7900, lng: -73.9527 }
      },
      {
        name: "NYU Langone Medical Center",
        coordinates: { lat: 40.7421, lng: -73.9740 }
      }
    ]
  },
  {
    name: "Boston",
    coordinates: { lat: 42.3601, lng: -71.0589 },
    hospitals: [
      {
        name: "Massachusetts General Hospital",
        coordinates: { lat: 42.3626, lng: -71.0686 }
      }
    ]
  },
  {
    name: "Chicago",
    coordinates: { lat: 41.8781, lng: -87.6298 },
    hospitals: [
      {
        name: "Northwestern Memorial Hospital",
        coordinates: { lat: 41.8946, lng: -87.6209 }
      }
    ]
  },
  {
    name: "Los Angeles",
    coordinates: { lat: 34.0522, lng: -118.2437 },
    hospitals: [
      {
        name: "Cedars-Sinai Medical Center",
        coordinates: { lat: 34.0753, lng: -118.3804 }
      }
    ]
  },
  {
    name: "Miami",
    coordinates: { lat: 25.7617, lng: -80.1918 },
    hospitals: [
      {
        name: "Jackson Memorial Hospital",
        coordinates: { lat: 25.7917, lng: -80.2127 }
      }
    ]
  },
  {
    name: "Houston",
    coordinates: { lat: 29.7604, lng: -95.3698 },
    hospitals: [
      {
        name: "MD Anderson Cancer Center",
        coordinates: { lat: 29.7070, lng: -95.3971 }
      }
    ]
  },
  {
    name: "San Francisco",
    coordinates: { lat: 37.7749, lng: -122.4194 },
    hospitals: [
      {
        name: "UCSF Medical Center",
        coordinates: { lat: 37.7629, lng: -122.4580 }
      }
    ]
  },
  {
    name: "Seattle",
    coordinates: { lat: 47.6062, lng: -122.3321 },
    hospitals: [
      {
        name: "Harborview Medical Center",
        coordinates: { lat: 47.6037, lng: -122.3215 }
      }
    ]
  },
  {
    name: "Denver",
    coordinates: { lat: 39.7392, lng: -104.9903 },
    hospitals: [
      {
        name: "Denver Health Medical Center",
        coordinates: { lat: 39.7274, lng: -104.9903 }
      }
    ]
  },
  {
    name: "Philadelphia",
    coordinates: { lat: 39.9526, lng: -75.1652 },
    hospitals: []
  }
];

export default function MapView({ center, radius, onCenterChange }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
  const cityMarkers = useRef<mapboxgl.Marker[]>([]);
  const hospitalMarkers = useRef<mapboxgl.Marker[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const isCleanedUp = useRef(false);

  const calculateZoomLevel = useCallback((radiusMiles: number): number => {
    const radiusInDegrees = radiusMiles / 69;
    const diameter = radiusInDegrees * 2;
    return Math.max(3, Math.min(15, 9.5 - Math.log2(diameter)));
  }, []);

  const createCircleData = useCallback((center: { lat: number; lng: number }, radiusMiles: number) => {
    const points = 64;
    const km = radiusMiles * 1.60934;
    const ret = [];
    const distanceX = km/(111.320*Math.cos(center.lat*Math.PI/180));
    const distanceY = km/110.574;

    let theta, x, y;
    for(let i=0; i<points; i++) {
      theta = (i/points)*(2*Math.PI);
      x = center.lng + distanceX*Math.cos(theta);
      y = center.lat + distanceY*Math.sin(theta);
      ret.push([x, y]);
    }
    ret.push(ret[0]);

    return {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [ret]
      },
      properties: {}
    } as GeoJSON.Feature<GeoJSON.Polygon>;
  }, []);

  const cleanup = useCallback(() => {
    if (isCleanedUp.current) return;
    isCleanedUp.current = true;

    // First, remove all markers
    cityMarkers.current.forEach(marker => {
      try {
        marker.remove();
      } catch (e) {
        console.error('Error removing city marker:', e);
      }
    });
    cityMarkers.current = [];

    hospitalMarkers.current.forEach(marker => {
      try {
        marker.remove();
      } catch (e) {
        console.error('Error removing hospital marker:', e);
      }
    });
    hospitalMarkers.current = [];

    // Then, if map exists
    if (map.current) {
      const mapInstance = map.current;

      try {
        if (mapInstance.loaded()) {
          // Remove layers first
          const layers = ['search-radius-fill', 'search-radius-border'];
          layers.forEach(layer => {
            if (mapInstance.getLayer(layer)) {
              mapInstance.removeLayer(layer);
            }
          });

          // Then remove source
          if (mapInstance.getSource('search-radius')) {
            mapInstance.removeSource('search-radius');
          }
        }
      } catch (e) {
        console.error('Error cleaning up map layers:', e);
      }

      // Finally remove the map
      try {
        mapInstance.remove();
      } catch (e) {
        console.error('Error removing map:', e);
      }
    }

    // Reset all refs
    map.current = null;
    circle.current = null;
    setIsInitialized(false);
  }, []);

  const initMap = useCallback(() => {
    if (!mapContainer.current || map.current || isCleanedUp.current) return;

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
        center: [center.lng, center.lat],
        zoom: calculateZoomLevel(radius),
        maxBounds: US_BOUNDS,
        dragRotate: false,
        pitchWithRotate: false,
        touchZoomRotate: false,
        pitch: 0,
        bearing: 0,
        minZoom: 3,
        maxZoom: 15
      });

      map.current = mapInstance;

      // Disable rotation
      mapInstance.dragRotate.disable();
      mapInstance.touchZoomRotate.disableRotation();

      const setupMap = () => {
        if (!mapInstance.loaded() || isCleanedUp.current) return;

        // Add city markers
        CITIES.forEach(city => {
          if (isCleanedUp.current) return;

          const el = document.createElement('div');
          el.className = 'city-marker';
          el.style.width = '20px';
          el.style.height = '20px';
          el.style.backgroundImage = 'url("data:image/svg+xml,%3Csvg width=\'20\' height=\'20\' viewBox=\'0 0 24 24\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M12 0c-4.198 0-8 3.403-8 7.602 0 4.198 3.469 9.21 8 16.398 4.531-7.188 8-12.2 8-16.398 0-4.199-3.801-7.602-8-7.602zm0 11c-1.657 0-3-1.343-3-3s1.343-3 3-3 3 1.343 3 3-1.343 3-3 3z\' fill=\'%23FF0000\'/%3E%3C/svg%3E")';
          el.style.backgroundSize = 'contain';
          el.style.cursor = 'pointer';

          const marker = new mapboxgl.Marker({ element: el })
            .setLngLat([city.coordinates.lng, city.coordinates.lat])
            .addTo(mapInstance);

          el.addEventListener('click', () => {
            if (!isCleanedUp.current) {
              setSelectedCity(city.name);
              onCenterChange(city.coordinates);
            }
          });

          cityMarkers.current.push(marker);
        });

        // Add circle layers
        if (!isCleanedUp.current) {
          mapInstance.addSource('search-radius', {
            type: 'geojson',
            data: createCircleData(center, radius)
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
        }
      };

      // Setup map once loaded
      mapInstance.once('load', setupMap);

      // Handle map clicks
      mapInstance.on('click', (e) => {
        if (!mapInstance.loaded() || isCleanedUp.current) return;
        onCenterChange({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });

      // Error handling
      mapInstance.on('error', (e) => {
        console.error('Mapbox error:', e.error);
        if (!isCleanedUp.current) {
          setError('Map encountered an error. Please refresh the page.');
        }
      });

    } catch (err) {
      console.error('Map initialization error:', err);
      if (!isCleanedUp.current) {
        setError('Failed to initialize map. Please refresh the page.');
      }
    }
  }, [center, radius, calculateZoomLevel, createCircleData, onCenterChange]);

  const updateHospitalMarkers = useCallback(() => {
    if (isCleanedUp.current) return;

    hospitalMarkers.current.forEach(marker => {
      try {
        marker.remove();
      } catch (e) {
        console.error('Error removing hospital marker:', e);
      }
    });
    hospitalMarkers.current = [];

    if (selectedCity && map.current?.loaded()) {
      const city = CITIES.find(c => c.name === selectedCity);
      if (city) {
        city.hospitals.forEach(hospital => {
          if (isCleanedUp.current) return;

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
            .addTo(map.current!);

          hospitalMarkers.current.push(marker);
        });
      }
    }
  }, [selectedCity]);

  // Initialize map
  useEffect(() => {
    isCleanedUp.current = false;
    initMap();
    return cleanup;
  }, [initMap, cleanup]);

  // Update circle when center or radius changes
  useEffect(() => {
    if (!map.current?.loaded() || !circle.current || !isInitialized || isCleanedUp.current) return;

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
      console.error('Error updating circle:', err);
      if (!isCleanedUp.current) {
        setError('Error updating map view');
      }
    }
  }, [center, radius, calculateZoomLevel, createCircleData, isInitialized]);

  // Update hospital markers when selected city changes
  useEffect(() => {
    if (!isCleanedUp.current) {
      updateHospitalMarkers();
    }
  }, [updateHospitalMarkers]);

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