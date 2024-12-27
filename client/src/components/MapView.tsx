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
  const mapInitialized = useRef(false);

  // Clear existing markers
  const clearMarkers = useCallback(() => {
    console.log('Clearing existing markers:', markers.current.length);
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];
  }, []);

  // Add markers for jobs
  const updateMarkers = useCallback(() => {
    if (!map.current || !mapInitialized.current) {
      console.warn('Map not ready for markers:', { 
        mapExists: !!map.current,
        initialized: mapInitialized.current
      });
      return;
    }

    console.log('Updating markers for jobs:', jobs.length);
    clearMarkers();

    // Create a basic marker first to verify functionality
    jobs.forEach((job) => {
      // Create a simple div element for the marker
      const el = document.createElement('div');
      el.innerHTML = '📍'; // Simple pin emoji for initial testing
      el.style.fontSize = '24px';
      el.style.cursor = 'pointer';
      el.className = 'map-marker';

      console.log('Adding marker for job:', {
        title: job.title,
        location: job.location,
        element: el
      });

      const marker = new mapboxgl.Marker({
        element: el,
        anchor: 'bottom'
      })
        .setLngLat([job.location.lng, job.location.lat])
        .addTo(map.current!);

      markers.current.push(marker);
    });

    console.log('Added markers:', markers.current.length);
  }, [jobs]);

  // Create circle data
  const createCircleData = useCallback((center: { lat: number; lng: number }, radiusMiles: number) => {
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
  }, []);

  // Update map view
  const updateMapView = useCallback(() => {
    if (!map.current || !circle.current) {
      console.warn('Cannot update map view:', {
        mapExists: !!map.current,
        circleExists: !!circle.current
      });
      return;
    }

    console.log('Updating map view:', { center, radius });

    // Update circle data
    const circleData = createCircleData(center, radius);
    circle.current.setData(circleData);

    // Calculate bounds
    const radiusInDegrees = radius / 69;
    const bounds = new mapboxgl.LngLatBounds(
      [center.lng - radiusInDegrees, center.lat - radiusInDegrees],
      [center.lng + radiusInDegrees, center.lat + radiusInDegrees]
    );

    // Fit map to bounds
    map.current.fitBounds(bounds, {
      padding: 50,
      duration: 1000
    });

    // Update markers after view change
    updateMarkers();
  }, [center, radius, createCircleData, updateMarkers]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    console.log('Starting map initialization');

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
        zoom: 9,
        maxBounds: US_BOUNDS
      });

      map.current = mapInstance;

      mapInstance.on('load', () => {
        console.log('Map loaded, setting up circle layer');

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

        circle.current = mapInstance.getSource('search-radius') as mapboxgl.GeoJSONSource;
        mapInitialized.current = true;

        console.log('Map initialization complete, adding initial markers');
        updateMarkers();
      });

      mapInstance.on('click', (e) => {
        onCenterChange({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });

      return () => {
        console.log('Cleaning up map instance');
        clearMarkers();
        mapInstance.remove();
        map.current = null;
        circle.current = null;
        mapInitialized.current = false;
      };
    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please refresh the page.');
    }
  }, [center, radius, createCircleData, updateMarkers, clearMarkers, onCenterChange]);

  // Update view when dependencies change
  useEffect(() => {
    if (map.current?.loaded() && circle.current) {
      console.log('Dependencies changed, updating map view');
      updateMapView();
    }
  }, [updateMapView]);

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