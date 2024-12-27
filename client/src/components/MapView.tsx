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
  const initializationCompleted = useRef(false);

  // Clear existing markers
  const clearMarkers = useCallback(() => {
    try {
      console.log(`Clearing ${markers.current.length} existing markers`);
      markers.current.forEach((marker) => marker.remove());
      markers.current = [];
    } catch (err) {
      console.error('Error clearing markers:', err);
    }
  }, []);

  // Add markers for jobs
  const updateMarkers = useCallback(() => {
    if (!map.current) {
      console.warn('Map instance not available, cannot update markers');
      return;
    }

    if (!map.current.loaded()) {
      console.warn('Map not fully loaded, deferring marker update');
      return;
    }

    try {
      console.log(`Starting marker update for ${jobs.length} jobs`);
      clearMarkers();

      jobs.forEach((job) => {
        try {
          const distance = calculateDistance(
            center.lat,
            center.lng,
            job.location.lat,
            job.location.lng
          );

          // Create marker element with pin design
          const el = document.createElement('div');
          el.innerHTML = `
            <div class="relative group">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${
                distance <= radius ? 'text-primary' : 'text-primary/50'
              }">
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" fill="${distance <= radius ? 'currentColor' : 'none'}" fill-opacity="0.1"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
              <div class="absolute inset-0 opacity-20 rounded-full transition-transform group-hover:scale-125"></div>
            </div>
          `;
          el.className = 'map-marker';

          // Create popup
          const popup = new mapboxgl.Popup({ 
            offset: [0, -20],
            closeButton: false,
            closeOnClick: true,
          }).setHTML(`
            <div class="p-3">
              <h3 class="font-medium text-base">${job.title}</h3>
              <p class="text-sm text-muted-foreground">${job.hospital}</p>
              <div class="mt-2 flex items-center gap-2">
                <span class="text-sm font-medium">$${job.salary.toLocaleString()}/week</span>
                <span class="text-xs text-muted-foreground">(${Math.round(distance)} miles away)</span>
              </div>
            </div>
          `);

          // Add marker to map
          const marker = new mapboxgl.Marker({
            element: el,
            anchor: 'bottom',
            scale: 1,
          })
            .setLngLat([job.location.lng, job.location.lat])
            .setPopup(popup)
            .addTo(map.current!);

          markers.current.push(marker);
        } catch (err) {
          console.error(`Error adding marker for job ${job.id}:`, err);
        }
      });

      console.log(`Successfully added ${markers.current.length} markers to the map`);
    } catch (error) {
      console.error('Error in updateMarkers:', error);
      setError('Failed to update job markers on the map');
    }
  }, [jobs, center, radius, clearMarkers]);

  // Calculate appropriate zoom level based on radius
  const calculateZoomLevel = useCallback((radiusMiles: number): number => {
    // A smaller divisor will result in a closer zoom
    const divisor = 50; 
    const zoom = Math.max(3, Math.min(15, Math.log2(380 / radiusMiles) + 8));
    console.log(`Calculated zoom level ${zoom} for radius ${radiusMiles} miles`);
    return zoom;
  }, []);

  // Create circle data
  const createCircleData = useCallback(
    (center: { lat: number; lng: number }, radiusMiles: number) => {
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
        ret.push(ret[0]); // Close the circle

        return {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [ret],
          },
          properties: {},
        } as GeoJSON.Feature<GeoJSON.Polygon>;
      } catch (err) {
        console.error('Error creating circle data:', err);
        throw new Error('Failed to create search radius visualization');
      }
    },
    []
  );

  // Update map view
  const updateMapView = useCallback(() => {
    if (!map.current) {
      console.warn('Map instance not available for view update');
      return;
    }

    if (!map.current.loaded()) {
      console.warn('Map not fully loaded for view update');
      return;
    }

    if (!circle.current) {
      console.warn('Circle source not initialized');
      return;
    }

    try {
      console.log('Updating map view with new center/radius');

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

      // Calculate the required zoom level based on the radius
      const newZoom = calculateZoomLevel(radius);

      // Fit the map to include all markers with padding
      map.current.fitBounds(bounds, {
        padding: { top: 50, bottom: 50, left: 50, right: 50 },
        duration: 1000,
        maxZoom: newZoom,
      });

      // Update marker styles based on new center/radius
      updateMarkers();
    } catch (err) {
      console.error('Error updating map view:', err);
      setError('Failed to update map visualization');
    }
  }, [center, radius, jobs, createCircleData, calculateZoomLevel, updateMarkers]);

  // Initialize map
  useEffect(() => {
    if (initializationCompleted.current || !mapContainer.current || map.current) {
      return;
    }

    const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
    if (!token) {
      setError('Mapbox access token is missing');
      return;
    }

    try {
      console.log('Starting map initialization...');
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
        minZoom: 3,
        maxZoom: 15,
      });

      map.current = mapInstance;

      // Disable rotation
      mapInstance.dragRotate.disable();
      mapInstance.touchZoomRotate.disableRotation();

      mapInstance.on('load', () => {
        try {
          console.log('Map loaded, setting up layers...');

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
              'fill-color': '#000',
              'fill-opacity': 0.1,
            },
          });

          mapInstance.addLayer({
            id: 'search-radius-border',
            type: 'line',
            source: 'search-radius',
            paint: {
              'line-color': '#000',
              'line-width': 2,
              'line-opacity': 0.3,
            },
          });

          circle.current = mapInstance.getSource('search-radius') as mapboxgl.GeoJSONSource;

          // Initialize markers
          updateMarkers();

          // Mark initialization as complete
          initializationCompleted.current = true;
          console.log('Map initialization completed successfully');
        } catch (err) {
          console.error('Error in map load handler:', err);
          setError('Failed to initialize map layers');
        }
      });

      mapInstance.on('click', (e) => {
        try {
          const newCenter = { lat: e.lngLat.lat, lng: e.lngLat.lng };
          onCenterChange(newCenter);
        } catch (err) {
          console.error('Error handling map click:', err);
        }
      });

      mapInstance.on('error', (e) => {
        console.error('Mapbox error:', e);
        setError('Map encountered an error. Please refresh the page.');
      });

      // Handle cleanup
      return () => {
        clearMarkers();
        if (mapInstance.loaded()) {
          mapInstance.remove();
        }
        map.current = null;
        circle.current = null;
        initializationCompleted.current = false;
      };
    } catch (err) {
      console.error('Error during map initialization:', err);
      setError('Failed to initialize map. Please refresh the page.');
    }
  }, [center, radius, calculateZoomLevel, createCircleData, updateMarkers, clearMarkers, onCenterChange]);

  // Update markers and view when dependencies change
  useEffect(() => {
    if (!initializationCompleted.current) {
      console.log('Skipping updates - map not yet initialized');
      return;
    }

    if (jobs.length > 0) {
      console.log(`Updating view for ${jobs.length} jobs`);
      updateMapView();
    }
  }, [jobs, updateMapView]);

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