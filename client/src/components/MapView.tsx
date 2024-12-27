import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { AlertTriangle } from 'lucide-react';

interface MapViewProps {
  center: { lat: number; lng: number };
  radius: number;
  onCenterChange: (center: { lat: number; lng: number }) => void;
}

// US bounds
const US_BOUNDS = [
  [-125.0011, 24.9493], // Southwest coordinates
  [-66.9326, 49.5904]   // Northeast coordinates
] as mapboxgl.LngLatBoundsLike; // Type assertion to fix bounds type error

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
        center: [-98.5795, 39.8283], // Center of US
        zoom: 3.5, // Zoom level to show entire US
        attributionControl: true,
        maxBounds: US_BOUNDS,
        dragRotate: false,
        pitchWithRotate: false,
        pitch: 0,
        bearing: 0,
        preserveDrawingBuffer: true,
        antialias: true,
        renderWorldCopies: false,
        minZoom: 3,
        maxZoom: 15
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

          // Add the circle source
          mapInstance.addSource('search-radius', {
            type: 'geojson',
            data: createCircleData(center, radius)
          });

          // Add fill layer for the circle
          mapInstance.addLayer({
            id: 'search-radius-fill',
            type: 'fill',
            source: 'search-radius',
            paint: {
              'fill-color': '#ff0000',
              'fill-opacity': 0.15,
            },
          });

          // Add border layer for the circle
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

          // Calculate zoom level based on radius
          const zoomLevel = Math.max(3, Math.min(15, 9 - Math.log2(radius/10)));

          // After setup, fly to the initial center point
          mapInstance.flyTo({
            center: [center.lng, center.lat],
            zoom: zoomLevel,
            essential: true
          });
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

      // Add click handler for selecting new center point
      mapInstance.on('click', (e) => {
        const newCenter = { lat: e.lngLat.lat, lng: e.lngLat.lng };
        console.log('New center selected:', newCenter);
        onCenterChange(newCenter);

        // Calculate zoom level based on radius
        const zoomLevel = Math.max(3, Math.min(15, 9 - Math.log2(radius/10)));

        // Fly to the new center
        mapInstance?.flyTo({
          center: [newCenter.lng, newCenter.lat],
          zoom: zoomLevel,
          essential: true
        });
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
      circle.current.setData(createCircleData(center, radius));

      // Update zoom level when radius changes
      if (map.current) {
        const zoomLevel = Math.max(3, Math.min(15, 9 - Math.log2(radius/10)));
        map.current.flyTo({
          center: [center.lng, center.lat],
          zoom: zoomLevel,
          essential: true
        });
      }
    } catch (err) {
      console.error('Error updating circle:', err);
      setError('Failed to update map visualization.');
    }
  }, [center, radius]);

  // Helper function to create circle GeoJSON
  function createCircleData(center: { lat: number; lng: number }, radiusMiles: number) {
    const points = 64;
    const km = radiusMiles * 1.60934; // Convert miles to kilometers
    const coords = {
      latitude: center.lat,
      longitude: center.lng
    };
    const ret = [];
    const distanceX = km/(111.320*Math.cos(coords.latitude*Math.PI/180));
    const distanceY = km/110.574;

    let theta;
    let x;
    let y;

    for(let i=0; i<points; i++) {
      theta = (i/points)*(2*Math.PI);
      x = coords.longitude + distanceX*Math.cos(theta);
      y = coords.latitude + distanceY*Math.sin(theta);
      ret.push([x, y]);
    }
    ret.push(ret[0]); // Close the circle

    return {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [ret]
      },
      properties: {}
    } as GeoJSON.Feature<GeoJSON.Polygon>;
  }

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