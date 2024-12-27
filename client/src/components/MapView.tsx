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
  const [isInitialized, setIsInitialized] = useState(false);

  // Clear existing markers
  const clearMarkers = useCallback(() => {
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];
  }, []);

  // Add markers for jobs
  const updateMarkers = useCallback(() => {
    if (!map.current?.loaded()) {
      console.log('Map not loaded yet, skipping marker update');
      return;
    }

    try {
      console.log(`Updating markers for ${jobs.length} jobs`);
      clearMarkers();

      jobs.forEach((job) => {
        const distance = calculateDistance(
          center.lat,
          center.lng,
          job.location.lat,
          job.location.lng
        );

        // Create marker element with pin design
        const el = document.createElement('div');
        el.innerHTML = `
          <div class="relative">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${
              distance <= radius ? 'text-primary' : 'text-primary/50'
            }">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
            <div class="absolute inset-0 ${
              distance <= radius 
                ? 'bg-primary shadow-lg' 
                : 'bg-primary/30'
            } opacity-20 rounded-full"></div>
          </div>
        `;
        el.className = 'map-marker';
        el.style.width = '24px';
        el.style.height = '24px';

        // Create popup
        const popup = new mapboxgl.Popup({ offset: [0, -20] }).setHTML(`
          <div class="p-2">
            <h3 class="font-medium">${job.title}</h3>
            <p class="text-sm text-gray-600">${job.hospital}</p>
            <p class="text-sm text-gray-600">$${job.salary}/week</p>
            <p class="text-xs text-muted-foreground mt-1">
              ${Math.round(distance)} miles from search center
            </p>
          </div>
        `);

        // Add marker to map
        const marker = new mapboxgl.Marker({
          element: el,
          anchor: 'bottom',
        })
          .setLngLat([job.location.lng, job.location.lat])
          .setPopup(popup)
          .addTo(map.current!);

        markers.current.push(marker);
      });

      console.log(`Added ${markers.current.length} markers to the map`);
    } catch (error) {
      console.error('Error updating markers:', error);
      setError('Failed to update job markers on the map');
    }
  }, [jobs, center, radius, clearMarkers]);

  // Calculate appropriate zoom level based on radius
  const calculateZoomLevel = useCallback((radiusMiles: number): number => {
    const radiusInDegrees = radiusMiles / 69;
    const diameter = radiusInDegrees * 2;
    const zoomLevel = Math.max(3, Math.min(15, 9.5 - Math.log2(diameter)));
    return zoomLevel;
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
    if (!map.current || !circle.current) {
      console.log('Map or circle source not initialized yet');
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
        duration: 1500,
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
    if (!mapContainer.current || map.current) return;

    const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
    if (!token) {
      setError('Mapbox access token is missing');
      return;
    }

    try {
      console.log('Initializing map...');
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
        scrollZoom: true,
      });

      map.current = mapInstance;

      // Disable rotation
      mapInstance.dragRotate.disable();
      mapInstance.touchZoomRotate.disableRotation();

      const onMapLoad = () => {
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
          setIsInitialized(true);
          console.log('Map initialization complete');

          // Add markers for initial jobs
          updateMarkers();
        } catch (err) {
          console.error('Error setting up map layers:', err);
          setError('Failed to initialize map visualization');
        }
      };

      const onClick = (e: mapboxgl.MapMouseEvent) => {
        try {
          const newCenter = { lat: e.lngLat.lat, lng: e.lngLat.lng };
          onCenterChange(newCenter);
        } catch (err) {
          console.error('Error handling map click:', err);
        }
      };

      const onError = (e: mapboxgl.ErrorEvent) => {
        console.error('Mapbox error:', e.error);
        setError('Map encountered an error. Please refresh the page.');
      };

      // Set up event listeners
      mapInstance.on('load', onMapLoad);
      mapInstance.on('click', onClick);
      mapInstance.on('error', onError);

      return () => {
        // Clean up event listeners
        mapInstance?.off('load', onMapLoad);
        mapInstance?.off('click', onClick);
        mapInstance?.off('error', onError);
        clearMarkers();

        // Remove the map
        if (mapInstance?.loaded()) {
          mapInstance.remove();
        }

        // Reset refs and state
        map.current = null;
        circle.current = null;
        setIsInitialized(false);
      };
    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please refresh the page.');
    }
  }, [center, radius, createCircleData, calculateZoomLevel, updateMarkers, clearMarkers]);

  // Update markers when jobs change
  useEffect(() => {
    if (isInitialized && jobs.length > 0) {
      console.log(`Jobs data updated: ${jobs.length} jobs available`);
      updateMarkers();
    }
  }, [jobs, updateMarkers, isInitialized]);

  // Update map when center or radius changes
  useEffect(() => {
    if (isInitialized) {
      updateMapView();
    }
  }, [updateMapView, isInitialized]);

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