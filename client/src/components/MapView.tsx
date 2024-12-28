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

// US bounds
const US_BOUNDS = [
  [-125.0011, 24.9493], // Southwest coordinates
  [-66.9326, 49.5904]   // Northeast coordinates
] as mapboxgl.LngLatBoundsLike;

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

export default function MapView({ center, radius, onCenterChange, jobs = [] }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markers = useRef<mapboxgl.Marker[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Initialize map
  useEffect(() => {
    let isMounted = true;
    console.log('MapView: Starting initialization');

    async function initializeMap() {
      try {
        // Validate token
        const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
        if (!token) {
          throw new Error('Mapbox token is missing');
        }

        mapboxgl.accessToken = token;

        // Clean up existing map instance if it exists
        if (map.current) {
          console.log('MapView: Cleaning up existing map');
          markers.current.forEach(marker => marker.remove());
          markers.current = [];
          map.current.remove();
          map.current = null;
        }

        if (!mapContainer.current || !isMounted) return;

        console.log('MapView: Creating new map instance');
        const mapInstance = new mapboxgl.Map({
          container: mapContainer.current,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [center.lng, center.lat],
          zoom: 4,
          maxBounds: US_BOUNDS
        });

        // Wait for map to load
        await new Promise((resolve, reject) => {
          mapInstance.once('load', resolve);
          mapInstance.once('error', reject);
        });

        if (!isMounted) {
          mapInstance.remove();
          return;
        }

        console.log('MapView: Map loaded, initializing features');

        // Initialize circle layer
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
            'fill-opacity': 0.15
          }
        });

        mapInstance.addLayer({
          id: 'search-radius-border',
          type: 'line',
          source: 'search-radius',
          paint: {
            'line-color': '#ff0000',
            'line-width': 2,
            'line-opacity': 0.6
          }
        });

        // Update circle
        const circleSource = mapInstance.getSource('search-radius') as mapboxgl.GeoJSONSource;
        const points = 64;
        const km = radius * 1.60934;
        const coords = {
          latitude: center.lat,
          longitude: center.lng,
        };
        const ret = [];
        const distanceX = km / (111.320 * Math.cos(coords.latitude * Math.PI / 180));
        const distanceY = km / 110.574;

        for (let i = 0; i < points; i++) {
          const theta = (i / points) * (2 * Math.PI);
          const x = coords.longitude + distanceX * Math.cos(theta);
          const y = coords.latitude + distanceY * Math.sin(theta);
          ret.push([x, y]);
        }
        ret.push(ret[0]);

        circleSource.setData({
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [ret]
          },
          properties: {}
        });

        console.log('MapView: Adding markers for', jobs.length, 'jobs');

        // Add markers
        const bounds = new mapboxgl.LngLatBounds();
        jobs.forEach(job => {
          const isWithinRadius = calculateDistance(
            center.lat,
            center.lng,
            job.location.lat,
            job.location.lng
          ) <= radius;

          bounds.extend([job.location.lng, job.location.lat]);

          const el = document.createElement('div');
          el.className = 'map-marker';
          el.style.backgroundColor = isWithinRadius ? '#ff0000' : '#666666';
          el.style.width = '20px';
          el.style.height = '20px';
          el.style.borderRadius = '50%';
          el.style.border = '2px solid white';
          el.style.boxShadow = '0 0 4px rgba(0,0,0,0.3)';
          el.style.opacity = isWithinRadius ? '1' : '0.6';

          const marker = new mapboxgl.Marker({ element: el })
            .setLngLat([job.location.lng, job.location.lat])
            .addTo(mapInstance);

          markers.current.push(marker);
        });

        // Fit bounds to show all markers
        mapInstance.fitBounds(bounds, {
          padding: 50,
          maxZoom: 12
        });

        // Add click handler
        const clickHandler = (e: mapboxgl.MapMouseEvent) => {
          if (isMounted) {
            onCenterChange({ lat: e.lngLat.lat, lng: e.lngLat.lng });
          }
        };

        mapInstance.on('click', clickHandler);
        map.current = mapInstance;

        console.log('MapView: Initialization complete');
      } catch (err) {
        console.error('MapView: Initialization error:', err);
        if (isMounted) {
          setError('Failed to initialize map. Please refresh the page.');
        }
      }
    }

    initializeMap();

    return () => {
      console.log('MapView: Cleanup started');
      isMounted = false;
      if (map.current) {
        markers.current.forEach(marker => marker.remove());
        markers.current = [];
        map.current.remove();
        map.current = null;
      }
      console.log('MapView: Cleanup complete');
    };
  }, [center, radius, jobs, onCenterChange]);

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