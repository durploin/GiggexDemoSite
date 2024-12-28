import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { AlertTriangle } from 'lucide-react';
import type { Job } from '@/lib/types';

interface MapViewProps {
  center: { lat: number; lng: number };
  radius: number;
  onCenterChange: (center: { lat: number; lng: number }) => void;
  jobs?: Job[];
}

// Continental US bounds
const US_BOUNDS: mapboxgl.LngLatBoundsLike = [
  [-124.848974, 24.396308], // Southwest coordinates
  [-66.885444, 49.384358]   // Northeast coordinates
];

export default function MapView({ center, radius, onCenterChange }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mapContainer.current) return;

    try {
      const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
      if (!token) {
        setError('Mapbox token is missing');
        return;
      }

      mapboxgl.accessToken = token;

      // Clean up existing map
      if (map.current) {
        map.current.remove();
        map.current = null;
      }

      // Basic map initialization
      const mapInstance = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [center.lng, center.lat],
        zoom: 8
      });

      // Set up click handler
      mapInstance.on('click', (e) => {
        onCenterChange({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });

      map.current = mapInstance;

      return () => {
        if (mapInstance) {
          mapInstance.remove();
        }
      };
    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please refresh the page.');
    }
  }, [center, onCenterChange]);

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