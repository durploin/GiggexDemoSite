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

export default function MapView({ center, radius, onCenterChange }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    console.log('MapView: Starting initialization');

    if (!mapContainer.current) {
      console.error('MapView: Container ref is null');
      return;
    }

    try {
      const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
      console.log('MapView: Token available:', !!token);

      if (!token) {
        throw new Error('Mapbox token is missing');
      }

      mapboxgl.accessToken = token;
      console.log('MapView: Set access token');

      // Clean up existing map
      if (map.current) {
        console.log('MapView: Cleaning up existing map');
        map.current.remove();
        map.current = null;
      }

      console.log('MapView: Creating new map instance');
      const mapInstance = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [center.lng, center.lat],
        zoom: 8
      });

      mapInstance.on('error', (e) => {
        console.error('MapView: Mapbox error:', e);
        setError('Map error occurred. Please refresh the page.');
      });

      mapInstance.on('load', () => {
        console.log('MapView: Map loaded successfully');
      });

      mapInstance.on('click', (e) => {
        console.log('MapView: Click event', e.lngLat);
        onCenterChange({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });

      map.current = mapInstance;
      console.log('MapView: Initialization complete');

      return () => {
        console.log('MapView: Cleanup started');
        if (mapInstance) {
          mapInstance.remove();
        }
        console.log('MapView: Cleanup complete');
      };
    } catch (err) {
      console.error('MapView: Initialization error:', err);
      setError(err instanceof Error ? err.message : 'Failed to initialize map');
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