import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { AlertTriangle } from 'lucide-react';

interface MapViewProps {
  center: { lat: number; lng: number };
  radius: number;
  onCenterChange: (center: { lat: number; lng: number }) => void;
}

export default function MapView({ center, radius, onCenterChange }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mapContainer.current) return;

    // Check for Mapbox token
    if (!import.meta.env.VITE_MAPBOX_ACCESS_TOKEN) {
      console.error('Mapbox token missing');
      setError('Mapbox access token is missing. Please check environment configuration.');
      return;
    }

    try {
      // Set access token
      mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
      console.log('Initializing map with center:', center);

      // Initialize map
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v12', // Changed to streets style for better visibility
        center: [center.lng, center.lat],
        zoom: 10,
        attributionControl: true,
      });

      // Add handlers
      map.current.on('load', () => {
        console.log('Map loaded successfully');
        if (!map.current) return;

        // Add the search radius circle
        map.current.addSource('search-radius', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [center.lng, center.lat],
            },
            properties: {
              radius: radius,
            },
          },
        });

        map.current.addLayer({
          id: 'search-radius-fill',
          type: 'circle',
          source: 'search-radius',
          paint: {
            'circle-radius': ['*', ['get', 'radius'], 50],
            'circle-color': 'hsl(187, 56%, 45%)',
            'circle-opacity': 0.2,
          },
        });

        circle.current = map.current.getSource('search-radius') as mapboxgl.GeoJSONSource;
      });

      map.current.on('error', (e) => {
        console.error('Mapbox error:', e);
        setError('Failed to load map resources. Please check your internet connection.');
      });

      map.current.on('moveend', () => {
        if (!map.current) return;
        const newCenter = map.current.getCenter();
        onCenterChange({ lat: newCenter.lat, lng: newCenter.lng });
      });

      return () => {
        map.current?.remove();
      };
    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please ensure you have a valid Mapbox token and try again.');
    }
  }, []);

  // Update circle when center or radius changes
  useEffect(() => {
    if (!circle.current) return;

    circle.current.setData({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [center.lng, center.lat],
      },
      properties: {
        radius: radius,
      },
    });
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