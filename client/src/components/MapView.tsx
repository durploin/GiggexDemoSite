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

// Philadelphia coordinates
const PHILLY_COORDS = {
  lat: 39.9526,
  lng: -75.1652
};

// Update hospital marker data with all locations
const HOSPITAL_LOCATIONS = [
  {
    name: "Mount Sinai Hospital",
    coordinates: { lat: 40.7900, lng: -73.9527 }
  },
  {
    name: "NYU Langone Medical Center",
    coordinates: { lat: 40.7421, lng: -73.9740 }
  },
  {
    name: "Massachusetts General Hospital",
    coordinates: { lat: 42.3626, lng: -71.0686 }
  },
  {
    name: "Northwestern Memorial Hospital",
    coordinates: { lat: 41.8946, lng: -87.6209 }
  },
  {
    name: "Cedars-Sinai Medical Center",
    coordinates: { lat: 34.0753, lng: -118.3804 }
  },
  {
    name: "Jackson Memorial Hospital",
    coordinates: { lat: 25.7917, lng: -80.2127 }
  },
  {
    name: "MD Anderson Cancer Center",
    coordinates: { lat: 29.7070, lng: -95.3971 }
  },
  {
    name: "UCSF Medical Center",
    coordinates: { lat: 37.7629, lng: -122.4580 }
  },
  {
    name: "Harborview Medical Center",
    coordinates: { lat: 47.6037, lng: -122.3215 }
  },
  {
    name: "Denver Health Medical Center",
    coordinates: { lat: 39.7274, lng: -104.9903 }
  }
];

export default function MapView({ center, radius, onCenterChange }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
  const marker = useRef<mapboxgl.Marker | null>(null);
  const hospitalMarkers = useRef<mapboxgl.Marker[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // Calculate appropriate zoom level based on radius
  const calculateZoomLevel = useCallback((radiusMiles: number): number => {
    const radiusInDegrees = radiusMiles / 69;
    const diameter = radiusInDegrees * 2;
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

    try {
      mapboxgl.accessToken = token;

      const mapInstance = new mapboxgl.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: [PHILLY_COORDS.lng, PHILLY_COORDS.lat],
        zoom: 10,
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
          // Add Philadelphia marker
          marker.current = new mapboxgl.Marker({ color: "#FF0000" })
            .setLngLat([PHILLY_COORDS.lng, PHILLY_COORDS.lat])
            .setPopup(new mapboxgl.Popup().setHTML("<h3>Philadelphia</h3>"))
            .addTo(mapInstance);

          // Add hospital markers
          hospitalMarkers.current = HOSPITAL_LOCATIONS.map(hospital => {
            const el = document.createElement('div');
            el.className = 'hospital-marker';
            el.style.backgroundColor = '#4A90E2';
            el.style.width = '15px';
            el.style.height = '15px';
            el.style.borderRadius = '50%';
            el.style.border = '2px solid white';
            el.style.boxShadow = '0 0 2px rgba(0,0,0,0.3)';

            return new mapboxgl.Marker({ element: el })
              .setLngLat([hospital.coordinates.lng, hospital.coordinates.lat])
              .setPopup(new mapboxgl.Popup().setHTML(`<h3>${hospital.name}</h3>`))
              .addTo(mapInstance);
          });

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

        // Remove markers
        marker.current?.remove();
        hospitalMarkers.current.forEach(marker => marker.remove());

        // Remove the map
        if (mapInstance?.loaded()) {
          mapInstance.remove();
        }

        // Reset refs and state
        map.current = null;
        circle.current = null;
        marker.current = null;
        hospitalMarkers.current = [];
        setIsInitialized(false);
      };
    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please refresh the page.');
    }
  }, []);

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