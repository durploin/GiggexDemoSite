import { useEffect, useRef, useState, useCallback } from 'react';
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
  const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);

  // Clear existing markers
  const clearMarkers = useCallback(() => {
    markers.current.forEach(marker => marker.remove());
    markers.current = [];
  }, []);

  // Create circle data
  const createCircleData = useCallback((center: { lat: number; lng: number }, radiusMiles: number) => {
    try {
      const points = 64;
      const km = radiusMiles * 1.60934;
      const coords = {
        latitude: center.lat,
        longitude: center.lng,
      };
      const ret = [];
      const distanceX = km / (111.320 * Math.cos(coords.latitude * Math.PI / 180));
      const distanceY = km / 110.574;

      let theta, x, y;
      for (let i = 0; i < points; i++) {
        theta = (i / points) * (2 * Math.PI);
        x = coords.longitude + distanceX * Math.cos(theta);
        y = coords.latitude + distanceY * Math.sin(theta);
        ret.push([x, y]);
      }
      ret.push(ret[0]);

      return {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [ret],
        },
        properties: {},
      } as GeoJSON.Feature<GeoJSON.Polygon>;
    } catch (error) {
      console.error('Error creating circle data:', error);
      throw error;
    }
  }, []);

  // Calculate the bounds that include all jobs
  const calculateJobsBounds = useCallback(() => {
    const bounds = new mapboxgl.LngLatBounds();

    // Include all job locations
    jobs.forEach(job => {
      bounds.extend([job.location.lng, job.location.lat]);
    });

    // Include the search area
    const radiusInDegrees = radius / 69;
    bounds.extend([
      center.lng - radiusInDegrees,
      center.lat - radiusInDegrees
    ]);
    bounds.extend([
      center.lng + radiusInDegrees,
      center.lat + radiusInDegrees
    ]);

    return bounds;
  }, [jobs, center, radius]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    const initializeMap = async () => {
      try {
        const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
        if (!token) {
          throw new Error('Mapbox token is missing');
        }

        mapboxgl.accessToken = token;

        // Calculate initial bounds to show all jobs
        const bounds = calculateJobsBounds();

        const mapInstance = new mapboxgl.Map({
          container: mapContainer.current!,
          style: 'mapbox://styles/mapbox/streets-v12',
          bounds: bounds,
          maxBounds: US_BOUNDS,
        });

        await new Promise((resolve, reject) => {
          mapInstance.once('load', resolve);
          mapInstance.once('error', reject);
        });

        // Add circle source and layers
        mapInstance.addSource('search-radius', {
          type: 'geojson',
          data: createCircleData(center, radius),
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

        map.current = mapInstance;
        circle.current = mapInstance.getSource('search-radius') as mapboxgl.GeoJSONSource;
        setIsMapReady(true);

        mapInstance.on('click', (e) => {
          onCenterChange({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        });
      } catch (error) {
        console.error('Map initialization error:', error);
        setError('Failed to initialize map. Please refresh the page.');
      }
    };

    initializeMap();

    return () => {
      if (map.current) {
        clearMarkers();
        map.current.remove();
        map.current = null;
        circle.current = null;
        setIsMapReady(false);
      }
    };
  }, [center, radius, createCircleData, clearMarkers, onCenterChange, calculateJobsBounds]);

  // Update map
  useEffect(() => {
    if (!isMapReady || !map.current || !circle.current) return;

    try {
      // Update circle
      const circleData = createCircleData(center, radius);
      circle.current.setData(circleData);

      // Clear existing markers
      clearMarkers();

      // Add markers for all jobs
      jobs.forEach(job => {
        try {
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

          const marker = new mapboxgl.Marker({ element: el })
            .setLngLat([job.location.lng, job.location.lat])
            .addTo(map.current!);

          markers.current.push(marker);
        } catch (err) {
          console.error('Error adding marker:', err);
        }
      });

      // Update bounds to include all jobs and search area
      const bounds = calculateJobsBounds();
      map.current.fitBounds(bounds, {
        padding: 50,
        maxZoom: 12,
      });
    } catch (error) {
      console.error('Error updating map:', error);
      setError('Failed to update map visualization');
    }
  }, [center, radius, jobs, isMapReady, createCircleData, clearMarkers, calculateJobsBounds]);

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