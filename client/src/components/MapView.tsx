import { useEffect, useRef, useState, useCallback, useImperativeHandle, forwardRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { AlertTriangle } from 'lucide-react';

interface Hospital {
  id: number;
  name: string;
  location: { lat: number; lng: number };
}

interface MapViewProps {
  center: { lat: number; lng: number } | null;
  radius: number;
  onCenterChange: (center: { lat: number; lng: number }) => void;
  onZoomChange?: (zoom: number) => void;
  hospitals?: Hospital[];
}

export interface MapViewHandle {
  zoomIn: () => void;
  zoomOut: () => void;
}

// US bounds - adjusted to show just continental US
const US_BOUNDS = [
  [-135, 24.396308], // Southwest coordinates
  [-55, 50]   // Northeast coordinates
] as mapboxgl.LngLatBoundsLike;

// Zoom level threshold for clustering
const CLUSTER_THRESHOLD = 8.5;

const MapView = forwardRef<MapViewHandle, MapViewProps>(
  ({ center, radius, onCenterChange, onZoomChange, hospitals = [] }, ref) => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const circle = useRef<mapboxgl.GeoJSONSource | null>(null);
    const hospitalMarkers = useRef<mapboxgl.Marker[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isInitialized, setIsInitialized] = useState(false);
    const [currentZoom, setCurrentZoom] = useState<number>(2.8);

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
      hospitalMarkers.current.forEach(marker => marker.remove());
      hospitalMarkers.current = [];

      if (!map.current) return;

      if (currentZoom <= CLUSTER_THRESHOLD) {
        const gridSize = 2; 
        const groups = new Map<string, Hospital[]>();

        hospitals.forEach(hospital => {
          const gridX = Math.floor(hospital.location.lng / gridSize);
          const gridY = Math.floor(hospital.location.lat / gridSize);
          const key = `${gridX},${gridY}`;

          if (!groups.has(key)) {
            groups.set(key, []);
          }
          groups.get(key)!.push(hospital);
        });

        groups.forEach((groupHospitals, key) => {
          const avgLat = groupHospitals.reduce((sum, h) => sum + h.location.lat, 0) / groupHospitals.length;
          const avgLng = groupHospitals.reduce((sum, h) => sum + h.location.lng, 0) / groupHospitals.length;

          const el = document.createElement('div');
          el.className = 'hospital-cluster-marker';
          el.innerHTML = `
            <div style="
              background-color: #4A90E2;
              color: white;
              border-radius: 50%;
              width: 36px;
              height: 36px;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 11px;
              border: 2px solid white;
              box-shadow: 0 0 4px rgba(0,0,0,0.3);
              line-height: 1;
            ">
              ${groupHospitals.length}:${groupHospitals.length * 3}
            </div>
          `;

          const marker = new mapboxgl.Marker({ element: el })
            .setLngLat([avgLng, avgLat])
            .addTo(map.current!);

          // Create popup content safely without innerHTML
          const popupContainer = document.createElement('div');
          popupContainer.style.maxWidth = '200px';

          const headerDiv = document.createElement('div');
          headerDiv.style.cssText = `
            margin: 0 0 8px;
            padding: 4px 8px;
            background-color: #f3f4f6;
            border-radius: 4px;
            text-align: center;
          `;

          const headerH4 = document.createElement('h4');
          headerH4.style.cssText = `
            margin: 0;
            font-size: 12px;
            font-weight: 600;
          `;
          headerH4.textContent = `${groupHospitals.length} Hospitals : ${groupHospitals.length * 3} Jobs`;

          const hospitalList = document.createElement('ul');
          hospitalList.style.cssText = `
            margin: 0;
            padding-left: 16px;
            font-size: 12px;
            line-height: 1.4;
          `;

          groupHospitals.forEach(h => {
            const listItem = document.createElement('li');
            listItem.textContent = h.name; // Safe text insertion
            hospitalList.appendChild(listItem);
          });

          headerDiv.appendChild(headerH4);
          popupContainer.appendChild(headerDiv);
          popupContainer.appendChild(hospitalList);

          const popup = new mapboxgl.Popup({
            offset: 25,
            closeButton: false,
            closeOnClick: false
          })
            .setDOMContent(popupContainer);

          // Show popup on hover
          el.addEventListener('mouseenter', () => {
            marker.setPopup(popup);
            popup.addTo(map.current!);
          });

          el.addEventListener('mouseleave', () => {
            popup.remove();
          });

          hospitalMarkers.current.push(marker);
        });
      } else {
        hospitals.forEach(hospital => {
          const el = document.createElement('div');
          el.className = 'hospital-marker';
          el.innerHTML = `
            <div style="
              background-color: #4A90E2;
              color: white;
              border-radius: 50%;
              width: 36px;
              height: 36px;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 16px;
              border: 2px solid white;
              box-shadow: 0 0 4px rgba(0,0,0,0.3);
              line-height: 1;
            ">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                stroke-width="2"
              >
                <path d="M12 5v14M5 12h14" stroke-linecap="round"/>
              </svg>
            </div>
          `;
          el.style.display = 'flex';
          el.style.alignItems = 'center';
          el.style.justifyContent = 'center';
          el.style.width = '36px';
          el.style.height = '36px';

          const marker = new mapboxgl.Marker({ element: el })
            .setLngLat([hospital.location.lng, hospital.location.lat])
            .addTo(map.current!);

          // Create popup content safely without innerHTML
          const popupContainer = document.createElement('div');
          popupContainer.style.padding = '5px';

          const contentDiv = document.createElement('div');
          contentDiv.style.cssText = `
            background-color: #f3f4f6;
            border-radius: 4px;
            padding: 4px 8px;
            text-align: center;
          `;

          const hospitalNameH4 = document.createElement('h4');
          hospitalNameH4.style.cssText = 'margin: 0; font-size: 12px; font-weight: 600;';
          hospitalNameH4.textContent = hospital.name; // Safe text insertion

          const jobsP = document.createElement('p');
          jobsP.style.cssText = 'margin: 2px 0 0; font-size: 11px; color: #6b7280;';
          jobsP.textContent = '3 Jobs Available';

          contentDiv.appendChild(hospitalNameH4);
          contentDiv.appendChild(jobsP);
          popupContainer.appendChild(contentDiv);

          const popup = new mapboxgl.Popup({
            offset: 25,
            closeButton: false,
            closeOnClick: false
          })
            .setDOMContent(popupContainer);

          // Show popup on hover
          el.addEventListener('mouseenter', () => {
            marker.setPopup(popup);
            popup.addTo(map.current!);
          });

          el.addEventListener('mouseleave', () => {
            popup.remove();
          });

          hospitalMarkers.current.push(marker);
        });
      }
    }, [hospitals, currentZoom]);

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
      } catch (err) {
        console.error('Error updating map view:', err);
        setError('Failed to update map visualization');
      }
    }, [center, radius, createCircleData, calculateZoomLevel, isInitialized]);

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
          touchZoomRotate: false,
          pitch: 0,
          bearing: 0,
          minZoom: 2.8,
          maxZoom: 15,
          scrollZoom: true
        });

        mapInstance.on('zoom', () => {
          const zoom = mapInstance.getZoom();
          setCurrentZoom(zoom);
          onZoomChange?.(zoom);
        });

        mapInstance.once('load', () => {
          mapInstance.fitBounds(US_BOUNDS, {
            padding: 0,
            duration: 0
          });
        });

        const onMapLoad = async () => {
          if (!mapInstance?.loaded()) return;

          try {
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
            updateHospitalMarkers();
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

          hospitalMarkers.current.forEach(marker => marker.remove());

          if (mapInstance?.loaded()) {
            mapInstance.remove();
          }

          map.current = null;
          circle.current = null;
          hospitalMarkers.current = [];
          setIsInitialized(false);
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
    }, [updateHospitalMarkers, hospitals, currentZoom]);

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        if (!map.current) return;
        const zoom = map.current.getZoom();
        map.current.easeTo({
          zoom: Math.min(zoom + 1, 15),
          duration: 300
        });
        onZoomChange?.(map.current.getZoom());
      },
      zoomOut: () => {
        if (!map.current) return;
        const zoom = map.current.getZoom();
        map.current.easeTo({
          zoom: Math.max(zoom - 1, 2.8),
          duration: 300
        });
        onZoomChange?.(map.current.getZoom());
      }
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