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
const US_BOUNDS: [number, number][] = [
  [-124.848974, 24.396308], // Southwest coordinates
  [-66.885444, 49.384358]   // Northeast coordinates
];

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

  useEffect(() => {
    console.log('MapView: Initializing with', jobs.length, 'jobs');

    // Verify container exists
    if (!mapContainer.current) {
      console.error('MapView: No container found');
      return;
    }

    // Verify token
    const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
    if (!token) {
      setError('Mapbox token is missing');
      return;
    }

    // Initialize Mapbox
    mapboxgl.accessToken = token;

    // Clear existing map
    if (map.current) {
      console.log('MapView: Cleaning up existing map');
      markers.current.forEach(marker => marker.remove());
      markers.current = [];
      map.current.remove();
    }

    console.log('MapView: Creating map');
    const mapInstance = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      bounds: [
        [Math.max(US_BOUNDS[0][0], center.lng - 10), Math.max(US_BOUNDS[0][1], center.lat - 10)],
        [Math.min(US_BOUNDS[1][0], center.lng + 10), Math.min(US_BOUNDS[1][1], center.lat + 10)]
      ],
      fitBoundsOptions: {
        padding: 50
      }
    });

    // Setup map event handlers
    mapInstance.on('load', () => {
      console.log('MapView: Map loaded');

      // Add search radius circle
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
      const ret = [];

      for (let i = 0; i < points; i++) {
        const angle = (i / points) * (2 * Math.PI);
        const latOffset = (km / 111.32) * Math.sin(angle);
        const lonOffset = (km / (111.32 * Math.cos(center.lat * Math.PI / 180))) * Math.cos(angle);
        const lat = center.lat + latOffset;
        const lon = center.lng + lonOffset;
        ret.push([lon, lat]);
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

      // Add markers
      console.log('MapView: Adding markers');
      const bounds = new mapboxgl.LngLatBounds();

      jobs.forEach((job, index) => {
        console.log(`MapView: Processing job ${index + 1}/${jobs.length}:`, job.title);

        const isWithinRadius = calculateDistance(
          center.lat,
          center.lng,
          job.location.lat,
          job.location.lng
        ) <= radius;

        const el = document.createElement('div');
        el.className = 'map-marker';
        el.style.backgroundColor = isWithinRadius ? '#ff0000' : '#666666';
        el.style.width = '20px';
        el.style.height = '20px';
        el.style.borderRadius = '50%';
        el.style.border = '2px solid white';
        el.style.boxShadow = '0 0 4px rgba(0,0,0,0.3)';
        el.style.opacity = isWithinRadius ? '1' : '0.6';

        const marker = new mapboxgl.Marker(el)
          .setLngLat([job.location.lng, job.location.lat])
          .addTo(mapInstance);

        markers.current.push(marker);
        bounds.extend([job.location.lng, job.location.lat]);
      });

      // Fit map to show all markers
      if (jobs.length > 0) {
        mapInstance.fitBounds(bounds, {
          padding: { top: 50, bottom: 50, left: 50, right: 50 },
          maxZoom: 12
        });
      }
    });

    mapInstance.on('click', (e) => {
      onCenterChange({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    });

    map.current = mapInstance;

    return () => {
      console.log('MapView: Cleanup');
      markers.current.forEach(marker => marker.remove());
      markers.current = [];
      mapInstance.remove();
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