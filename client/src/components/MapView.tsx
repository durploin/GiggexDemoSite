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

// Major cities with their hospitals
const CITIES = [
  {
    name: "New York",
    coordinates: { lat: 40.7128, lng: -73.9060 },
    hospitals: [
      {
        name: "Mount Sinai Hospital",
        coordinates: { lat: 40.7900, lng: -73.9527 }
      },
      {
        name: "NYU Langone Medical Center",
        coordinates: { lat: 40.7421, lng: -73.9740 }
      }
    ]
  },
  {
    name: "Boston",
    coordinates: { lat: 42.3601, lng: -71.0589 },
    hospitals: [
      {
        name: "Massachusetts General Hospital",
        coordinates: { lat: 42.3626, lng: -71.0686 }
      }
    ]
  },
  {
    name: "Chicago",
    coordinates: { lat: 41.8781, lng: -87.6298 },
    hospitals: [
      {
        name: "Northwestern Memorial Hospital",
        coordinates: { lat: 41.8946, lng: -87.6209 }
      }
    ]
  },
  {
    name: "Los Angeles",
    coordinates: { lat: 34.0522, lng: -118.2437 },
    hospitals: [
      {
        name: "Cedars-Sinai Medical Center",
        coordinates: { lat: 34.0753, lng: -118.3804 }
      }
    ]
  },
  {
    name: "Miami",
    coordinates: { lat: 25.7617, lng: -80.1918 },
    hospitals: [
      {
        name: "Jackson Memorial Hospital",
        coordinates: { lat: 25.7917, lng: -80.2127 }
      }
    ]
  },
  {
    name: "Houston",
    coordinates: { lat: 29.7604, lng: -95.3698 },
    hospitals: [
      {
        name: "MD Anderson Cancer Center",
        coordinates: { lat: 29.7070, lng: -95.3971 }
      }
    ]
  },
  {
    name: "San Francisco",
    coordinates: { lat: 37.7749, lng: -122.4194 },
    hospitals: [
      {
        name: "UCSF Medical Center",
        coordinates: { lat: 37.7629, lng: -122.4580 }
      }
    ]
  },
  {
    name: "Seattle",
    coordinates: { lat: 47.6062, lng: -122.3321 },
    hospitals: [
      {
        name: "Harborview Medical Center",
        coordinates: { lat: 47.6037, lng: -122.3215 }
      }
    ]
  },
  {
    name: "Denver",
    coordinates: { lat: 39.7392, lng: -104.9903 },
    hospitals: [
      {
        name: "Denver Health Medical Center",
        coordinates: { lat: 39.7274, lng: -104.9903 }
      }
    ]
  },
  {
    name: "Philadelphia",
    coordinates: { lat: 39.9526, lng: -75.1652 },
    hospitals: []
  }
];

export default function MapView({ center, radius, onCenterChange }: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
  const cityMarkers = useRef<mapboxgl.Marker[]>([]);
  const hospitalMarkers = useRef<mapboxgl.Marker[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);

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

  const updateHospitalMarkers = useCallback(() => {
    // Remove existing hospital markers
    hospitalMarkers.current.forEach(marker => {
      marker.remove();
    });
    hospitalMarkers.current = [];

    if (selectedCity) {
      const city = CITIES.find(c => c.name === selectedCity);
      if (city) {
        console.log(`Creating markers for ${city.hospitals.length} hospitals in ${city.name}`);
        city.hospitals.forEach(hospital => {
          const el = document.createElement('div');
          el.className = 'hospital-marker';
          el.style.backgroundColor = '#4A90E2';
          el.style.width = '12px';
          el.style.height = '12px';
          el.style.borderRadius = '50%';
          el.style.border = '2px solid white';
          el.style.boxShadow = '0 0 2px rgba(0,0,0,0.3)';

          const marker = new mapboxgl.Marker({ element: el })
            .setLngLat([hospital.coordinates.lng, hospital.coordinates.lat])
            .addTo(map.current!);

          hospitalMarkers.current.push(marker);
        });
        console.log(`Created ${hospitalMarkers.current.length} hospital markers`);
      }
    }
  }, [selectedCity]);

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

      // Update selected city based on center
      const nearestCity = CITIES.find(city => {
        const distance = calculateDistance(
          center.lat,
          center.lng,
          city.coordinates.lat,
          city.coordinates.lng
        );
        return distance <= 5; // Within 5 miles
      });

      if (nearestCity?.name !== selectedCity) {
        setSelectedCity(nearestCity?.name || null);
      }
    } catch (err) {
      console.error('Error updating map view:', err);
      setError('Failed to update map visualization');
    }
  }, [center, radius, createCircleData, calculateZoomLevel, isInitialized, selectedCity]);

  // Calculate distance between two points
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
          // Add city markers
          cityMarkers.current = CITIES.map(city => {
            // Create a custom element for the city marker
            const el = document.createElement('div');
            el.className = 'city-marker';
            el.style.width = '20px';  // Smaller size
            el.style.height = '20px'; // Smaller size
            el.style.backgroundImage = 'url("data:image/svg+xml,%3Csvg width=\'20\' height=\'20\' viewBox=\'0 0 24 24\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M12 0c-4.198 0-8 3.403-8 7.602 0 4.198 3.469 9.21 8 16.398 4.531-7.188 8-12.2 8-16.398 0-4.199-3.801-7.602-8-7.602zm0 11c-1.657 0-3-1.343-3-3s1.343-3 3-3 3 1.343 3 3-1.343 3-3 3z\' fill=\'%23FF0000\'/%3E%3C/svg%3E")';
            el.style.backgroundSize = 'contain';
            el.style.cursor = 'pointer';

            const marker = new mapboxgl.Marker({ element: el })
              .setLngLat([city.coordinates.lng, city.coordinates.lat])
              .addTo(mapInstance);

            // Add click handler to show hospitals
            el.addEventListener('click', () => {
              setSelectedCity(city.name);
              onCenterChange(city.coordinates);
            });

            return marker;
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
          setSelectedCity("Philadelphia"); // Set initial selected city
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
        cityMarkers.current.forEach(marker => marker.remove());
        hospitalMarkers.current.forEach(marker => marker.remove());

        // Remove layers and sources if they exist
        if (mapInstance?.getLayer('search-radius-fill')) {
          mapInstance.removeLayer('search-radius-fill');
        }
        if (mapInstance?.getLayer('search-radius-border')) {
          mapInstance.removeLayer('search-radius-border');
        }
        if (mapInstance?.getSource('search-radius')) {
          mapInstance.removeSource('search-radius');
        }

        // Remove the map
        mapInstance?.remove();

        // Reset refs and state
        map.current = null;
        circle.current = null;
        cityMarkers.current = [];
        hospitalMarkers.current = [];
        setIsInitialized(false);
      };
    } catch (err) {
      console.error('Map initialization error:', err);
      setError('Failed to initialize map. Please refresh the page.');
    }
  }, [center.lat, center.lng, radius, calculateZoomLevel, createCircleData, onCenterChange]);

  // Update map when center or radius changes
  useEffect(() => {
    updateMapView();
  }, [updateMapView]);

  // Update hospital markers when selected city changes
  useEffect(() => {
    updateHospitalMarkers();
  }, [updateHospitalMarkers]);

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