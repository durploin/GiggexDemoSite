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

  // Clear existing markers
  const clearMarkers = useCallback(() => {
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];
  }, []);

  // Add markers for jobs
  const updateMarkers = useCallback(() => {
    if (!map.current) return;

    clearMarkers();

    jobs.forEach((job) => {
      // Create marker element with pin design
      const el = document.createElement('div');
      el.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-8 h-8 text-primary">
          <path fill-rule="evenodd" d="M11.54 22.351l.07.04.028.016a.76.76 0 00.723 0l.028-.015.071-.041a16.975 16.975 0 001.144-.742 19.58 19.58 0 002.683-2.282c1.944-1.99 3.963-4.98 3.963-8.827a8.25 8.25 0 00-16.5 0c0 3.846 2.02 6.837 3.963 8.827a19.58 19.58 0 002.682 2.282 16.975 16.975 0 001.145.742zM12 13.5a3 3 0 100-6 3 3 0 000 6z" clip-rule="evenodd" />
        </svg>
      `;
      el.className = 'map-marker';

      // Create popup
      const popup = new mapboxgl.Popup({ 
        offset: 25,
        closeButton: false 
      }).setHTML(`
        <div class="p-3">
          <h3 class="font-medium">${job.title}</h3>
          <p class="text-sm text-muted-foreground">${job.hospital}</p>
          <p class="text-sm mt-2">$${job.salary.toLocaleString()}/week</p>
        </div>
      `);

      // Add marker to map
      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([job.location.lng, job.location.lat])
        .setPopup(popup)
        .addTo(map.current);

      markers.current.push(marker);
    });
  }, [jobs]);

  // Calculate zoom level based on radius
  const calculateZoomLevel = useCallback((radiusInMiles: number) => {
    const radiusInDegrees = radiusInMiles / 69;
    return Math.max(3, Math.min(15, 9.5 - Math.log2(radiusInDegrees * 2)));
  }, []);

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
    if (!map.current || !circle.current) return;

    // Update circle data
    const circleData = createCircleData(center, radius);
    circle.current.setData(circleData);

    // Calculate bounds that include all markers and the search radius
    const bounds = new mapboxgl.LngLatBounds();

    // Include search radius bounds
    const radiusInDegrees = radius / 69;
    bounds.extend([
      [center.lng - radiusInDegrees, center.lat - radiusInDegrees],
      [center.lng + radiusInDegrees, center.lat + radiusInDegrees],
    ]);

    // Include all job markers
    jobs.forEach((job) => {
      bounds.extend([job.location.lng, job.location.lat]);
    });

    // Fit the map to include all markers with padding
    map.current.fitBounds(bounds, {
      padding: { top: 50, bottom: 50, left: 50, right: 50 },
      duration: 1000,
      maxZoom: calculateZoomLevel(radius),
    });

    // Update markers
    updateMarkers();
  }, [center, radius, jobs, createCircleData, calculateZoomLevel, updateMarkers]);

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
        pitchWithRotate: false,
        touchZoomRotate: false,
        pitch: 0,
        bearing: 0,
      });

      map.current = mapInstance;

      // Disable rotation
      mapInstance.dragRotate.disable();
      mapInstance.touchZoomRotate.disableRotation();

      mapInstance.on('load', () => {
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

        // Add initial markers
        updateMarkers();
      });

      mapInstance.on('click', (e) => {
        const newCenter = { lat: e.lngLat.lat, lng: e.lngLat.lng };
        onCenterChange(newCenter);
      });

      return () => {
        clearMarkers();
        mapInstance.remove();
        map.current = null;
        circle.current = null;
      };
    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please refresh the page.');
    }
  }, [center, radius, createCircleData, calculateZoomLevel, updateMarkers, clearMarkers, onCenterChange]);

  // Update map when dependencies change
  useEffect(() => {
    if (map.current?.loaded() && circle.current) {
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