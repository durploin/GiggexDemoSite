import { useEffect, useRef, useState } from 'react';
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

function createCircleData(center: { lat: number; lng: number }, radiusMiles: number) {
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
}

function calculateZoomLevel(radiusMiles: number): number {
  const radiusInDegrees = radiusMiles / 69;
  const diameter = radiusInDegrees * 2;
  return Math.max(3, Math.min(15, 9.5 - Math.log2(diameter)));
}

export default function MapView({ center, radius, onCenterChange }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markers = useRef<mapboxgl.Marker[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Initialize map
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
        center: [center.lng, center.lat],
        zoom: calculateZoomLevel(radius),
        maxBounds: US_BOUNDS,
        dragRotate: false,
        touchZoomRotate: false,
        pitch: 0,
        bearing: 0,
        minZoom: 3,
        maxZoom: 15
      });

      map.current = mapInstance;

      // Basic setup
      mapInstance.dragRotate.disable();
      mapInstance.touchZoomRotate.disableRotation();

      const handleClick = (e: mapboxgl.MapMouseEvent) => {
        onCenterChange({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      };

      const handleLoad = () => {
        if (!mapInstance.loaded()) return;

        // Add markers for cities
        CITIES.forEach(city => {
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
            onCenterChange(city.coordinates);
          });

          markers.current.push(marker);
        });

        // Add circle layers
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
      };

      // Set up event handlers
      mapInstance.once('load', handleLoad);
      mapInstance.on('click', handleClick);

      return () => {
        // Remove event listeners first
        mapInstance.off('click', handleClick);
        mapInstance.off('load', handleLoad);

        // Remove markers
        markers.current.forEach(marker => {
          try {
            marker.remove();
          } catch (e) {
            console.error('Error removing marker:', e);
          }
        });
        markers.current = [];

        // Remove layers and source if map is loaded
        if (mapInstance.loaded()) {
          try {
            if (mapInstance.getLayer('search-radius-border')) {
              mapInstance.removeLayer('search-radius-border');
            }
            if (mapInstance.getLayer('search-radius-fill')) {
              mapInstance.removeLayer('search-radius-fill');
            }
            if (mapInstance.getSource('search-radius')) {
              mapInstance.removeSource('search-radius');
            }
          } catch (e) {
            console.error('Error removing layers:', e);
          }
        }

        // Finally remove the map
        mapInstance.remove();
        map.current = null;
      };
    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please refresh the page.');
    }
  }, []);

  // Update circle when center or radius changes
  useEffect(() => {
    const mapInstance = map.current;
    if (!mapInstance?.loaded()) return;

    try {
      const source = mapInstance.getSource('search-radius') as mapboxgl.GeoJSONSource;
      if (source) {
        source.setData(createCircleData(center, radius));

        const bounds = [
          [center.lng - radius/69, center.lat - radius/69],
          [center.lng + radius/69, center.lat + radius/69]
        ] as mapboxgl.LngLatBoundsLike;

        mapInstance.fitBounds(bounds, {
          padding: { top: 50, bottom: 50, left: 50, right: 50 },
          maxZoom: calculateZoomLevel(radius)
        });
      }
    } catch (err) {
      console.error('Error updating circle:', err);
    }
  }, [center, radius]);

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