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

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current) {
      console.error('Map container not found');
      return;
    }

    const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
    console.log('MapBox Token Status:', token ? 'Present' : 'Missing');

    if (!token) {
      console.error('Mapbox token missing');
      setError('Mapbox access token is missing. Please check environment configuration.');
      return;
    }

    let mapInstance: mapboxgl.Map | null = null;

    try {
      mapboxgl.accessToken = token;
      console.log('Initializing map with center:', center);

      mapInstance = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [center.lng, center.lat],
        zoom: 10,
        attributionControl: true,
      });

      map.current = mapInstance;

      // Setup event listeners
      const setupMapSources = () => {
        if (!mapInstance) return;
        console.log('Setting up map sources');

        try {
          mapInstance.addSource('search-radius', {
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

          mapInstance.addLayer({
            id: 'search-radius-fill',
            type: 'circle',
            source: 'search-radius',
            paint: {
              'circle-radius': ['*', ['get', 'radius'], 50],
              'circle-color': 'hsl(187, 56%, 45%)',
              'circle-opacity': 0.2,
            },
          });

          circle.current = mapInstance.getSource('search-radius') as mapboxgl.GeoJSONSource;
          console.log('Map sources setup complete');
        } catch (err) {
          console.error('Error setting up map sources:', err);
          setError('Failed to setup map layers. Please refresh the page.');
        }
      };

      mapInstance.on('load', () => {
        console.log('Map loaded successfully');
        setupMapSources();
      });

      mapInstance.on('error', (e) => {
        console.error('Mapbox error:', e);
        setError('Failed to load map resources. Please check your internet connection.');
      });

      mapInstance.on('moveend', () => {
        if (!mapInstance) return;
        const newCenter = mapInstance.getCenter();
        onCenterChange({ lat: newCenter.lat, lng: newCenter.lng });
      });

    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please ensure you have a valid Mapbox token and try again.');
    }

    // Cleanup
    return () => {
      if (mapInstance) {
        console.log('Cleaning up map instance');
        mapInstance.remove();
      }
    };
  }, []);

  // Update circle when center or radius changes
  useEffect(() => {
    if (!circle.current) {
      console.log('Circle source not yet initialized');
      return;
    }

    try {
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
      console.log('Updated circle position:', center);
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