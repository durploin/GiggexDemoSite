import { useEffect, useRef, useState, useCallback, useImperativeHandle, forwardRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { AlertTriangle } from 'lucide-react';

interface MapViewProps {
  center: { lat: number; lng: number } | null;
  radius: number;
  onCenterChange: (center: { lat: number; lng: number }) => void;
  onZoomChange?: (zoom: number) => void;
}

export interface MapViewHandle {
  zoomIn: () => void;
  zoomOut: () => void;
}

// US bounds - adjusted to show just continental US
const US_BOUNDS = [
  [-135, 24.396308], // Southwest coordinates - Extended further west to ensure LA/SF visibility
  [-55, 50]   // Northeast coordinates - Extended even further east to fully show east coast and new locations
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
      },
      {
        name: "NewYork-Presbyterian Hospital",
        coordinates: { lat: 40.7644, lng: -73.9550 }
      },
      {
        name: "Memorial Sloan Kettering Cancer Center",
        coordinates: { lat: 40.7644, lng: -73.9577 }
      }
    ]
  },
  {
    name: "Long Island",
    coordinates: { lat: 40.7539, lng: -73.7147 },
    hospitals: [
      {
        name: "Northwell Health Long Island Jewish Medical Center",
        coordinates: { lat: 40.7539, lng: -73.7147 }
      },
      {
        name: "Stony Brook University Hospital",
        coordinates: { lat: 40.9084, lng: -73.1193 }
      },
      {
        name: "Nassau University Medical Center",
        coordinates: { lat: 40.7432, lng: -73.5621 }
      }
    ]
  },
  {
    name: "Staten Island",
    coordinates: { lat: 40.5850, lng: -74.0847 },
    hospitals: [
      {
        name: "Staten Island University Hospital North",
        coordinates: { lat: 40.5850, lng: -74.0847 }
      },
      {
        name: "Richmond University Medical Center",
        coordinates: { lat: 40.6366, lng: -74.1168 }
      }
    ]
  },
  {
    name: "Bronx",
    coordinates: { lat: 40.8807, lng: -73.8780 },
    hospitals: [
      {
        name: "Montefiore Medical Center",
        coordinates: { lat: 40.8807, lng: -73.8780 }
      },
      {
        name: "BronxCare Health System",
        coordinates: { lat: 40.8449, lng: -73.9046 }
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
      },
      {
        name: "Brigham and Women's Hospital",
        coordinates: { lat: 42.3355, lng: -71.1070 }
      },
      {
        name: "Beth Israel Deaconess Medical Center",
        coordinates: { lat: 42.3389, lng: -71.1031 }
      }
    ]
  },
  {
    name: "Philadelphia",
    coordinates: { lat: 39.9526, lng: -75.1652 },
    hospitals: [
      {
        name: "Hospital of the University of Pennsylvania",
        coordinates: { lat: 39.9489, lng: -75.1927 }
      },
      {
        name: "Thomas Jefferson University Hospital",
        coordinates: { lat: 39.9489, lng: -75.1566 }
      },
      {
        name: "Temple University Hospital",
        coordinates: { lat: 39.9813, lng: -75.1530 }
      }
    ]
  },
  {
    name: "Baltimore",
    coordinates: { lat: 39.2904, lng: -76.6122 },
    hospitals: [
      {
        name: "Johns Hopkins Hospital",
        coordinates: { lat: 39.2970, lng: -76.5932 }
      },
      {
        name: "University of Maryland Medical Center",
        coordinates: { lat: 39.2876, lng: -76.6253 }
      },
      {
        name: "Mercy Medical Center",
        coordinates: { lat: 39.2915, lng: -76.6157 }
      }
    ]
  },
  {
    name: "Cleveland",
    coordinates: { lat: 41.4993, lng: -81.6944 },
    hospitals: [
      {
        name: "Cleveland Clinic",
        coordinates: { lat: 41.5024, lng: -81.6214 }
      },
      {
        name: "University Hospitals Cleveland Medical Center",
        coordinates: { lat: 41.5063, lng: -81.6057 }
      },
      {
        name: "MetroHealth Medical Center",
        coordinates: { lat: 41.4588, lng: -81.6944 }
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
      },
      {
        name: "University of Chicago Medical Center",
        coordinates: { lat: 41.7892, lng: -87.6044 }
      },
      {
        name: "Rush University Medical Center",
        coordinates: { lat: 41.8746, lng: -87.6697 }
      }
    ]
  },
  {
    name: "Rochester",
    coordinates: { lat: 44.0121, lng: -92.4802 },
    hospitals: [
      {
        name: "Mayo Clinic Hospital - Saint Marys",
        coordinates: { lat: 44.0201, lng: -92.4674 }
      },
      {
        name: "Mayo Clinic Hospital - Methodist",
        coordinates: { lat: 44.0224, lng: -92.4666 }
      },
      {
        name: "Mayo Clinic Hospital - Rochester",
        coordinates: { lat: 44.0232, lng: -92.4672 }
      }
    ]
  },
  {
    name: "Nashville",
    coordinates: { lat: 36.1627, lng: -86.7816 },
    hospitals: [
      {
        name: "Vanderbilt University Medical Center",
        coordinates: { lat: 36.1447, lng: -86.8027 }
      },
      {
        name: "TriStar Centennial Medical Center",
        coordinates: { lat: 36.1515, lng: -86.8096 }
      },
      {
        name: "Saint Thomas West Hospital",
        coordinates: { lat: 36.1326, lng: -86.8539 }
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
      },
      {
        name: "University of Miami Hospital",
        coordinates: { lat: 25.7890, lng: -80.2144 }
      },
      {
        name: "Mount Sinai Medical Center",
        coordinates: { lat: 25.7902, lng: -80.1401 }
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
      },
      {
        name: "Houston Methodist Hospital",
        coordinates: { lat: 29.7106, lng: -95.3996 }
      },
      {
        name: "Texas Children's Hospital",
        coordinates: { lat: 29.7066, lng: -95.3997 }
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
      },
      {
        name: "UCHealth University of Colorado Hospital",
        coordinates: { lat: 39.7446, lng: -104.8384 }
      },
      {
        name: "Presbyterian/St. Luke's Medical Center",
        coordinates: { lat: 39.7516, lng: -104.9694 }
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
      },
      {
        name: "Swedish Medical Center",
        coordinates: { lat: 47.6100, lng: -122.3200 }
      },
      {
        name: "UW Medical Center",
        coordinates: { lat: 47.6494, lng: -122.3075 }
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
      },
      {
        name: "San Francisco General Hospital",
        coordinates: { lat: 37.7558, lng: -122.4058 }
      },
      {
        name: "California Pacific Medical Center",
        coordinates: { lat: 37.7891, lng: -122.4332 }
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
      },
      {
        name: "UCLA Medical Center",
        coordinates: { lat: 34.0664, lng: -118.4452 }
      },
      {
        name: "USC Keck Hospital",
        coordinates: { lat: 34.0620, lng: -118.2019 }
      }
    ]
  }
];

const MapView = forwardRef<MapViewHandle, MapViewProps>(
  ({ center, radius, onCenterChange, onZoomChange }, ref) => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
    const cityMarkers = useRef<mapboxgl.Marker[]>([]);
    const hospitalMarkers = useRef<mapboxgl.Marker[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isInitialized, setIsInitialized] = useState(false);
    const [selectedCity, setSelectedCity] = useState<string | null>(null);

    const calculateZoomLevel = useCallback((radiusMiles: number): number => {
      const radiusInDegrees = radiusMiles / 69;
      const diameter = radiusInDegrees * 2;
      const zoomLevel = Math.max(1.8, Math.min(15, 9.5 - Math.log2(diameter)));
      return zoomLevel;
    }, []);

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
            el.innerHTML = `
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                style="color: #4A90E2;"
              >
                <rect x="2" y="2" width="20" height="20" rx="2" />
                <path d="M16 12h-3m0 0H8m5 0V9m0 3v3" />
              </svg>
            `;
            el.style.display = 'flex';
            el.style.alignItems = 'center';
            el.style.justifyContent = 'center';
            el.style.width = '16px';
            el.style.height = '16px';
            el.style.background = 'white';
            el.style.borderRadius = '50%';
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

    const updateMapView = useCallback(() => {
      if (!map.current || !circle.current || !isInitialized || !center) return;

      try {
        const circleData = createCircleData(center, radius);
        circle.current.setData(circleData);

        const newZoom = calculateZoomLevel(radius);

        const radiusInDegrees = radius / 69;
        const bounds = [
          [center.lng - radiusInDegrees, center.lat - radiusInDegrees],
          [center.lng + radiusInDegrees, center.lat + radiusInDegrees]
        ] as mapboxgl.LngLatBoundsLike;

        map.current.fitBounds(bounds, {
          padding: { top: 50, bottom: 50, left: 50, right: 50 },
          duration: 1500,
          maxZoom: newZoom
        });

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

    const handleZoomIn = useCallback(() => {
      if (!map.current) return;
      const currentZoom = map.current.getZoom();
      map.current.easeTo({
        zoom: Math.min(currentZoom + 1, 15),
        duration: 300
      });
      onZoomChange?.(map.current.getZoom());
    }, [onZoomChange]);

    const handleZoomOut = useCallback(() => {
      if (!map.current) return;
      const currentZoom = map.current.getZoom();
      map.current.easeTo({
        zoom: Math.max(currentZoom - 1, 2.8),
        duration: 300
      });
      onZoomChange?.(map.current.getZoom());
    }, [onZoomChange]);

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
          center: [-85, 39], // Moved center point further east to better balance coast visibility
          zoom: 2.8, // Further decreased zoom to ensure full visibility of both coasts
          dragRotate: false,
          pitchWithRotate: false,
          touchZoomRotate: false,
          pitch: 0,
          bearing: 0,
          minZoom: 2.8,
          maxZoom: 15,
          scrollZoom: true
        });

        mapInstance.once('load', () => {
          mapInstance.fitBounds(US_BOUNDS, {
            padding: 0, // Removed padding object completely for maximum view
            duration: 0
          });
        });

        const onMapLoad = async () => {
          if (!mapInstance?.loaded()) return;

          try {
            cityMarkers.current = CITIES.map(city => {
              const el = document.createElement('div');
              el.className = 'city-marker';
              el.style.width = '14px';
              el.style.height = '14px';
              el.style.backgroundImage = 'url("data:image/svg+xml,%3Csvg width=\'14\' height=\'14\' viewBox=\'0 0 24 24\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M12 0c-4.198 0-8 3.403-8 7.602 0 4.198 3.469 9.21 8 16.398 4.531-7.188 8-12.2 8-16.398 0-4.199-3.801-7.602-8-7.602zm0 11c-1.657 0-3-1.343-3-3s1.343-3 3-3 3 1.343 3 3-1.343 3-3 3z\' fill=\'%23FF0000\'/%3E%3C/svg%3E")';
              el.style.backgroundSize = 'contain';
              el.style.cursor = 'pointer';

              const marker = new mapboxgl.Marker({ element: el })
                .setLngLat([city.coordinates.lng, city.coordinates.lat])
                .addTo(mapInstance);

              el.addEventListener('click', () => {
                setSelectedCity(city.name);
                onCenterChange(city.coordinates);
              });

              return marker;
            });

            mapInstance.addSource('search-radius', {
              type: 'geojson',
              data: {
                type: 'Feature',
                geometry: {
                  type: 'Polygon',
                  coordinates: [[]] // Empty initial circle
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

        mapInstance.on('load', onMapLoad);
        mapInstance.on('click', onClick);
        mapInstance.on('error', onError);

        map.current = mapInstance;
        return () => {
          mapInstance?.off('load', onMapLoad);
          mapInstance?.off('click', onClick);
          mapInstance?.off('error', onError);

          cityMarkers.current.forEach(marker => marker.remove());
          hospitalMarkers.current.forEach(marker => marker.remove());

          if (mapInstance?.loaded()) {
            mapInstance.remove();
          }

          map.current = null;
          circle.current = null;
          cityMarkers.current = [];
          hospitalMarkers.current = [];
          setIsInitialized(false);
          setSelectedCity(null);
        };
      } catch (err) {
        console.error('Map initialization error:', err);
        setError('Failed to initialize map. Please refresh the page.');
      }
    }, []);

    useEffect(() => {
      if (center) {
        updateMapView();
      }
    }, [updateMapView, center]);

    useEffect(() => {
      updateHospitalMarkers();
    }, [updateHospitalMarkers]);

    useImperativeHandle(ref, () => ({
      zoomIn: handleZoomIn,
      zoomOut: handleZoomOut
    }));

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
);

MapView.displayName = "MapView";

export default MapView;