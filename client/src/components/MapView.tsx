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
      console.log('Starting map initialization...');
      mapboxgl.accessToken = token;

      // Verify token was set
      if (mapboxgl.accessToken !== token) {
        throw new Error('Failed to set Mapbox access token');
      }

      console.log('Creating map instance with center:', center);
      mapInstance = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [center.lng, center.lat],
        zoom: 10,
        attributionControl: true,
      });

      map.current = mapInstance;

      // Setup map sources and layers
      const setupMapSources = () => {
        if (!mapInstance) {
          console.error('Map instance not available for setup');
          return;
        }

        console.log('Setting up map sources and layers...');
        try {
          if (!mapInstance.loaded()) {
            console.error('Map not fully loaded when setting up sources');
            return;
          }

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
              'circle-color': '#ff0000', // Red color
              'circle-opacity': 0.15, // Light transparency
              'circle-stroke-width': 2,
              'circle-stroke-color': '#ff0000',
              'circle-stroke-opacity': 0.3,
            },
          });

          circle.current = mapInstance.getSource('search-radius') as mapboxgl.GeoJSONSource;
          console.log('Map sources and layers setup complete');
        } catch (err) {
          console.error('Error in setupMapSources:', err);
          setError('Failed to setup map visualization. Please refresh the page.');
        }
      };

      // Event Listeners
      mapInstance.on('load', () => {
        console.log('Map loaded event fired');
        setupMapSources();
      });

      mapInstance.on('error', (e) => {
        console.error('Mapbox error event:', e);
        setError('Failed to load map resources. Please check your internet connection.');
      });

      mapInstance.on('style.load', () => {
        console.log('Map style loaded successfully');
      });

      // Add click handler for selecting new center point
      mapInstance.on('click', (e) => {
        const newCenter = { lat: e.lngLat.lat, lng: e.lngLat.lng };
        console.log('New center selected:', newCenter);
        onCenterChange(newCenter);
      });

      mapInstance.on('moveend', () => {
        if (!mapInstance?.loaded()) {
          console.warn('Map not loaded during moveend event');
          return;
        }
        const newCenter = mapInstance.getCenter();
        console.log('Map moved to:', newCenter);
        onCenterChange({ lat: newCenter.lat, lng: newCenter.lng });
      });

    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please ensure you have a valid Mapbox token and try again.');
    }

    // Cleanup
    return () => {
      if (mapInstance?.loaded()) {
        console.log('Cleaning up map instance');
        mapInstance.remove();
      }
    };
  }, []); // Empty dependency array as we only want to initialize once

  // Update circle when center or radius changes
  useEffect(() => {
    if (!circle.current) {
      console.log('Circle source not yet initialized');
      return;
    }

    try {
      console.log('Updating circle position:', center);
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
    } catch (err) {
      console.error('Error updating circle:', err);
      setError('Failed to update map visualization.');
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