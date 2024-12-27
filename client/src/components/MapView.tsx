import { useEffect, useRef, useState, useCallback } from 'react';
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
] as mapboxgl.LngLatBoundsLike;

export default function MapView({ center, radius, onCenterChange }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // Calculate appropriate zoom level based on radius and viewport
  const calculateZoomLevel = useCallback((radiusMiles: number): number => {
    // Convert radius to approximate degrees (rough estimation)
    // 1 degree is approximately 69 miles at the equator
    const radiusInDegrees = radiusMiles / 69;

    // Calculate the diameter of our circle in degrees
    const diameter = radiusInDegrees * 2;

    // Base zoom calculation using the inverse of the diameter
    // Smaller diameter = higher zoom level
    // The constants are tuned to give appropriate zoom levels for our use case
    const zoomLevel = Math.max(3, Math.min(15, 9.5 - Math.log2(diameter)));

    return zoomLevel;
  }, []);

  // Create circle data
  const createCircleData = useCallback((center: { lat: number; lng: number }, radiusMiles: number) => {
    try {
      const points = 64;
      const km = radiusMiles * 1.60934;
      const coords = {
        latitude: center.lat,
        longitude: center.lng
      };
      const ret = [];
      const distanceX = km/(111.320*Math.cos(coords.latitude*Math.PI/180));
      const distanceY = km/110.574;

      let theta, x, y;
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
    } catch (err) {
      console.error('Error creating circle data:', err);
      throw new Error('Failed to create search radius visualization');
    }
  }, []);

  // Update map view
  const updateMapView = useCallback(() => {
    if (!map.current || !circle.current || !isInitialized) return;

    try {
      // Update circle data
      const circleData = createCircleData(center, radius);
      circle.current.setData(circleData);

      // Calculate the required zoom level based on the radius
      const newZoom = calculateZoomLevel(radius);

      // Calculate bounds for the circle
      const radiusInDegrees = radius / 69;
      const bounds = [
        [center.lng - radiusInDegrees, center.lat - radiusInDegrees],
        [center.lng + radiusInDegrees, center.lat + radiusInDegrees]
      ] as mapboxgl.LngLatBoundsLike;

      // Fit the map to the circle bounds with padding
      map.current.fitBounds(bounds, {
        padding: { top: 50, bottom: 50, left: 50, right: 50 },
        duration: 1500,
        maxZoom: newZoom
      });
    } catch (err) {
      console.error('Error updating map view:', err);
      setError('Failed to update map visualization');
    }
  }, [center, radius, createCircleData, calculateZoomLevel, isInitialized]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
    if (!token) {
      setError('Mapbox access token is missing');
      return;
    }

    let mapInstance: mapboxgl.Map | null = null;

    try {
      mapboxgl.accessToken = token;

      mapInstance = new mapboxgl.Map({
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
        scrollZoom: true
      });

      map.current = mapInstance;

      // Disable rotation
      mapInstance.dragRotate.disable();
      mapInstance.touchZoomRotate.disableRotation();

      const onMapLoad = async () => {
        if (!mapInstance?.loaded()) return;

        try {
          // Add circle source and layers
          mapInstance.addSource('search-radius', {
            type: 'geojson',
            data: createCircleData(center, radius)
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
        } catch (err) {
          console.error('Error setting up map layers:', err);
          setError('Failed to initialize map visualization');
        }
      };

      const onClick = (e: mapboxgl.MapMouseEvent) => {
        try {
          if (!map.current?.loaded()) return;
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
  }, []); // Empty dependency array since we only want to initialize once

  // Update map when center or radius changes
  useEffect(() => {
    updateMapView();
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