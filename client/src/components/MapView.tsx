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
  [-135, 24.396308], // Southwest coordinates
  [-55, 49]   // Northeast coordinates
] as mapboxgl.LngLatBoundsLike;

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
    const isUpdatingView = useRef(false);

    const calculateZoomLevel = useCallback((radiusMiles: number): number => {
      const radiusInDegrees = radiusMiles / 69;
      const diameter = radiusInDegrees * 2;
      return Math.max(1.8, Math.min(15, 9.5 - Math.log2(diameter)));
    }, []);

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

    const zoomToSearchArea = useCallback((location: { lat: number; lng: number }) => {
      if (!map.current || isUpdatingView.current) return;

      isUpdatingView.current = true;
      const newZoom = calculateZoomLevel(radius);
      const radiusInDegrees = radius / 69;
      const bounds = [
        [location.lng - radiusInDegrees, location.lat - radiusInDegrees],
        [location.lng + radiusInDegrees, location.lat + radiusInDegrees]
      ] as mapboxgl.LngLatBoundsLike;

      map.current.fitBounds(bounds, {
        padding: { top: 50, bottom: 50, left: 50, right: 50 },
        duration: 1500,
        maxZoom: newZoom,
      });

      setTimeout(() => {
        isUpdatingView.current = false;
      }, 1600);
    }, [radius, calculateZoomLevel]);

    const updateMapView = useCallback(() => {
      if (!map.current || !circle.current || !isInitialized || !center) return;

      try {
        // Update circle first
        const circleData = createCircleData(center, radius);
        circle.current.setData(circleData);

        // Calculate new zoom level based on radius
        const newZoom = calculateZoomLevel(radius);
        const radiusInDegrees = radius / 69;
        const bounds = [
          [center.lng - radiusInDegrees, center.lat - radiusInDegrees],
          [center.lng + radiusInDegrees, center.lat + radiusInDegrees]
        ] as mapboxgl.LngLatBoundsLike;

        // Update markers without removing existing ones
        HOSPITALS.forEach(hospital => {
          const distance = calculateDistance(
            center.lat,
            center.lng,
            hospital.coordinates.lat,
            hospital.coordinates.lng
          );

          const existingMarker = hospitalMarkers.current.find(
            marker => marker.getLngLat().lng === hospital.coordinates.lng && 
                     marker.getLngLat().lat === hospital.coordinates.lat
          );

          if (distance <= radius) {
            if (!existingMarker) {
              const el = document.createElement('div');
              el.className = 'hospital-marker';
              el.style.backgroundColor = '#4A90E2';
              el.style.width = '12px';
              el.style.height = '12px';
              el.style.borderRadius = '50%';
              el.style.border = '2px solid white';
              el.style.boxShadow = '0 0 2px rgba(0,0,0,0.3)';
              el.style.cursor = 'pointer';

              const marker = new mapboxgl.Marker({ element: el })
                .setLngLat([hospital.coordinates.lng, hospital.coordinates.lat])
                .addTo(map.current);

              const popup = new mapboxgl.Popup({
                closeButton: false,
                closeOnClick: false,
                offset: 15,
                className: 'hospital-popup'
              }).setHTML(`<div class="text-sm font-medium">${hospital.name}</div>`);

              el.addEventListener('mouseenter', () => {
                marker.setPopup(popup);
                popup.addTo(map.current!);
              });

              el.addEventListener('mouseleave', () => {
                popup.remove();
              });

              el.addEventListener('click', () => {
                onCenterChange(hospital.coordinates);
              });

              hospitalMarkers.current.push(marker);
            }
          } else if (existingMarker) {
            existingMarker.remove();
            hospitalMarkers.current = hospitalMarkers.current.filter(m => m !== existingMarker);
          }
        });

        // Find nearest city after marker updates
        const nearestCity = CITIES.find(city => {
          const distance = calculateDistance(
            center.lat,
            center.lng,
            city.coordinates.lat,
            city.coordinates.lng
          );
          return distance <= 5;
        });

        if (nearestCity?.name !== selectedCity) {
          setSelectedCity(nearestCity?.name || null);
        }

        // Finally, smoothly zoom to the area
        map.current.fitBounds(bounds, {
          padding: { top: 50, bottom: 50, left: 50, right: 50 },
          duration: 1000,
          maxZoom: newZoom
        });

      } catch (err) {
        console.error('Error updating map view:', err);
        setError('Failed to update map visualization');
      }
    }, [center, radius, createCircleData, calculateZoomLevel, isInitialized, selectedCity, onCenterChange]);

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
          center: [-85, 39],
          zoom: 2.8,
          dragRotate: false,
          pitchWithRotate: false,
          touchZoomRotate: true,
          touchPitch: false,
          pitch: 0,
          bearing: 0,
          minZoom: 2.8,
          maxZoom: 15,
          scrollZoom: {
            around: 'center',
          },
          interactive: true,
          dragPan: true,
        });

        mapInstance.addControl(new mapboxgl.NavigationControl({
          showCompass: false,
          visualizePitch: false,
        }), 'bottom-right');

        const nav = document.createElement('div');
        nav.className = 'mapboxgl-ctrl mapboxgl-ctrl-group touch-zoom-controls';
        nav.style.cssText = `
          position: absolute;
          bottom: 100px;
          right: 10px;
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          touch-action: manipulation;
        `;

        const zoomIn = document.createElement('button');
        zoomIn.className = 'mapboxgl-ctrl-zoom-in';
        zoomIn.style.cssText = `
          width: 44px;
          height: 44px;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          cursor: pointer;
          background: white;
          touch-action: manipulation;
          transition: background-color 0.2s;
        `;
        zoomIn.innerHTML = '+';
        zoomIn.addEventListener('touchstart', (e) => {
          e.preventDefault();
          handleZoomIn();
          zoomIn.style.backgroundColor = '#f3f4f6';
        });
        zoomIn.addEventListener('touchend', () => {
          zoomIn.style.backgroundColor = 'white';
        });

        const zoomOut = document.createElement('button');
        zoomOut.className = 'mapboxgl-ctrl-zoom-out';
        zoomOut.style.cssText = `
          width: 44px;
          height: 44px;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          cursor: pointer;
          border-top: 1px solid rgba(0,0,0,0.1);
          background: white;
          touch-action: manipulation;
          transition: background-color 0.2s;
        `;
        zoomOut.innerHTML = '−';
        zoomOut.addEventListener('touchstart', (e) => {
          e.preventDefault();
          handleZoomOut();
          zoomOut.style.backgroundColor = '#f3f4f6';
        });
        zoomOut.addEventListener('touchend', () => {
          zoomOut.style.backgroundColor = 'white';
        });

        nav.appendChild(zoomIn);
        nav.appendChild(zoomOut);
        mapContainer.current.appendChild(nav);


        mapInstance.once('load', () => {
          mapInstance.fitBounds(US_BOUNDS, {
            padding: 0,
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
                .setLngLat([city.coordinates.lng, city.coordinates.lat]);

              if (mapInstance) {
                marker.addTo(mapInstance);
              }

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
                  coordinates: [[]]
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

        const onClick = (e: mapboxgl.MapMouseEvent & { originalEvent: MouseEvent | TouchEvent }) => {
          if (!mapInstance?.loaded()) return;

          if (e.originalEvent instanceof MouseEvent && e.originalEvent.button !== 0) return;
          if (e.originalEvent instanceof TouchEvent && e.originalEvent.touches.length > 1) return;

          const clickLocation = { lat: e.lngLat.lat, lng: e.lngLat.lng };

          const nearestHospital = HOSPITALS.find(hospital => {
            const distance = calculateDistance(
              clickLocation.lat,
              clickLocation.lng,
              hospital.coordinates.lat,
              hospital.coordinates.lng
            );
            return distance <= radius;
          });

          onCenterChange(nearestHospital?.coordinates || clickLocation);
        };

        const onError = (e: mapboxgl.ErrorEvent) => {
          console.error('Mapbox error:', e.error);
          setError('Map encountered an error. Please refresh the page.');
        };

        mapInstance.on('touchstart', (e) => {
          if (e.originalEvent.touches.length > 1) {
            e.preventDefault();
          }
        });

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
    }, [onCenterChange, handleZoomIn, handleZoomOut, radius]);

    useEffect(() => {
      if (center) {
        updateMapView();
      }
    }, [updateMapView, center]);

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
      <div
        ref={mapContainer}
        className="w-full h-full rounded-lg overflow-hidden touch-manipulation"
        style={{ touchAction: 'pan-x pan-y' }}
      />
    );
  }
);

MapView.displayName = "MapView";

export default MapView;

const HOSPITALS = [
  // Houston Area
  {
    name: "Houston Methodist Hospital",
    coordinates: { lat: 29.707, lng: -95.4008 }
  },
  {
    name: "Memorial Hermann-Texas Medical Center",
    coordinates: { lat: 29.7040, lng: -95.3999 }
  },
  {
    name: "Baylor St. Luke's Medical Center",
    coordinates: { lat: 29.7100, lng: -95.3968 }
  },

  // Cleveland Area
  {
    name: "Cleveland Clinic Main Campus",
    coordinates: { lat: 41.5024, lng: -81.621 }
  },
  {
    name: "University Hospitals Cleveland Medical Center",
    coordinates: { lat: 41.5067, lng: -81.6059 }
  },
  {
    name: "MetroHealth Medical Center",
    coordinates: { lat: 41.4675, lng: -81.6944 }
  },

  // San Francisco Bay Area
  {
    name: "UCSF Medical Center at Parnassus",
    coordinates: { lat: 37.7629, lng: -122.4577 }
  },
  {
    name: "CPMC Van Ness Campus",
    coordinates: { lat: 37.7891, lng: -122.4221 }
  },
  {
    name: "Zuckerberg San Francisco General Hospital",
    coordinates: { lat: 37.7558, lng: -122.4058 }
  },
  {
    name: "Kaiser Permanente San Francisco",
    coordinates: { lat: 37.7850, lng: -122.4570 }
  },

  // Philadelphia Area
  {
    name: "Hospital of the University of Pennsylvania",
    coordinates: { lat: 39.9496, lng: -75.1927 }
  },
  {
    name: "Thomas Jefferson University Hospital",
    coordinates: { lat: 39.9489, lng: -75.1566 }
  },
  {
    name: "Pennsylvania Hospital",
    coordinates: { lat: 39.9452, lng: -75.1534 }
  },
  {
    name: "Temple University Hospital",
    coordinates: { lat: 39.9813, lng: -75.1521 }
  },

  // Rochester Area
  {
    name: "Mayo Clinic Rochester",
    coordinates: { lat: 44.0225, lng: -92.4669 }
  },
  {
    name: "Rochester Methodist Hospital",
    coordinates: { lat: 44.0121, lng: -92.4802 }
  },
  {
    name: "Saint Marys Hospital",
    coordinates: { lat: 44.0182, lng: -92.4832 }
  },

  // New York City Area
  {
    name: "NYU Langone Medical Center",
    coordinates: { lat: 40.7421, lng: -73.9739 }
  },
  {
    name: "Mount Sinai Hospital",
    coordinates: { lat: 40.7900, lng: -73.9527 }
  },
  {
    name: "NewYork-Presbyterian Hospital",
    coordinates: { lat: 40.7644, lng: -73.9550 }
  },
  {
    name: "Bellevue Hospital Center",
    coordinates: { lat: 40.7392, lng: -73.9765 }
  },

  // Boston Area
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
  },
  {
    name: "Boston Medical Center",
    coordinates: { lat: 42.3349, lng: -71.0724 }
  },

  // Chicago Area
  {
    name: "Northwestern Memorial Hospital",
    coordinates: { lat: 41.8946, lng: -87.6205 }
  },
  {
    name: "University of Chicago Medical Center",
    coordinates: { lat: 41.7892, lng: -87.6044 }
  },
  {
    name: "Rush University Medical Center",
    coordinates: { lat: 41.8746, lng: -87.6697 }
  },

  // Los Angeles Area
  {
    name: "Cedars-Sinai Medical Center",
    coordinates: { lat: 34.0758, lng: -118.3804 }
  },
  {
    name: "UCLA Medical Center",
    coordinates: { lat: 34.0664, lng: -118.4450 }
  },
  {
    name: "USC Keck Hospital",
    coordinates: { lat: 34.0622, lng: -118.2023 }
  },
  {
    name: "Children's Hospital Los Angeles",
    coordinates: { lat: 34.0977, lng: -118.2913 }
  },

  // Miami Area
  {
    name: "Jackson Memorial Hospital",
    coordinates: { lat: 25.7917, lng: -80.2127 }
  },
  {
    name: "University of Miami Hospital",
    coordinates: { lat: 25.7890, lng: -80.2149 }
  },
  {
    name: "Mount Sinai Medical Center Miami",
    coordinates: { lat: 25.7904, lng: -80.1402 }
  },

  // Seattle Area
  {
    name: "Harborview Medical Center",
    coordinates: { lat: 47.6033, lng: -122.3233 }
  },
  {
    name: "UW Medical Center - Montlake",
    coordinates: { lat: 47.6494, lng: -122.3075 }
  },
  {
    name: "Swedish Medical Center",
    coordinates: { lat: 47.6087, lng: -122.3208 }
  },

  // Baltimore Area
  {
    name: "Johns Hopkins Hospital",
    coordinates: { lat: 39.2964, lng: -76.5926 }
  },
  {
    name: "University of Maryland Medical Center",
    coordinates: { lat: 39.2872, lng: -76.6250 }
  },
  {
    name: "Mercy Medical Center",
    coordinates: { lat: 39.2912, lng: -76.6158 }
  },

  // Nashville Area
  {
    name: "Vanderbilt University Medical Center",
    coordinates: { lat: 36.1447, lng: -86.8027 }
  },
  {
    name: "TriStar Centennial Medical Center",
    coordinates: { lat: 36.1515, lng: -86.8046 }
  },
  {
    name: "Saint Thomas West Hospital",
    coordinates: { lat: 36.1319, lng: -86.8539 }
  },

  // Denver Area
  {
    name: "UCHealth University of Colorado Hospital",
    coordinates: { lat: 39.7446, lng: -104.8378 }
  },
  {
    name: "Denver Health Medical Center",
    coordinates: { lat: 39.7276, lng: -104.9901 }
  },
  {
    name: "Saint Joseph Hospital",
    coordinates: { lat: 39.7461, lng: -104.9694 }
  }
];

const CITIES = [
  // NYC and surrounding areas
  {
    name: "New York",
    coordinates: { lat: 40.7128, lng: -74.0060 }
  },
  {
    name: "Long Island",
    coordinates: { lat: 40.7539, lng: -73.7147 }
  },
  {
    name: "Staten Island",
    coordinates: { lat: 40.5850, lng: -74.0847 }
  },
  {
    name: "Bronx",
    coordinates: { lat: 40.8807, lng: -73.8780 }
  },
  // East Coast
  {
    name: "Boston",
    coordinates: { lat: 42.3601, lng: -71.0589 }
  },
  {
    name: "Philadelphia",
    coordinates: { lat: 39.9526, lng: -75.1652 }
  },
  {
    name: "Baltimore",
    coordinates: { lat: 39.2904, lng: -76.6122 }
  },
  {
    name: "Miami",
    coordinates: { lat: 25.7617, lng: -80.1918 }
  },
  // Midwest & South
  {
    name: "Cleveland",
    coordinates: { lat: 41.4993, lng: -81.6944 }
  },
  {
    name: "Chicago",
    coordinates: { lat: 41.8781, lng: -87.6298 }
  },
  {
    name: "Rochester",
    coordinates: { lat: 44.0121, lng: -92.4802 }
  },
  {
    name: "Nashville",
    coordinates: { lat: 36.1627, lng: -86.7816 }
  },
  {
    name: "Houston",
    coordinates: { lat: 29.7604, lng: -95.3698 }
  },
  // West Coast
  {
    name: "Denver",
    coordinates: { lat: 39.7392, lng: -104.9903 }
  },
  {
    name: "Seattle",
    coordinates: { lat: 47.6062, lng: -122.3321 }
  },
  {
    name: "San Francisco",
    coordinates: { lat: 37.7749, lng: -122.4194 }
  },
  {
    name: "Los Angeles",
    coordinates: { lat: 34.0522, lng: -118.2437 }
  }
];