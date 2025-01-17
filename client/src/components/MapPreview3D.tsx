import { useEffect, useRef } from 'react';
import { useThree, Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Grid } from '@react-three/drei';
import * as THREE from 'three';

interface MapPreview3DProps {
  center: { lat: number; lng: number } | null;
  hospitals: Array<{
    id: number;
    name: string;
    location: { lat: number; lng: number };
  }>;
}

function Scene({ center, hospitals }: MapPreview3DProps) {
  const { scene } = useThree();
  const groupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    if (!center || !groupRef.current) return;

    // Clear existing meshes
    groupRef.current.clear();

    // Create ground plane with better material
    const groundGeometry = new THREE.CircleGeometry(25, 64);
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: 0xe8f4f8,
      metalness: 0.1,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    groupRef.current.add(ground);

    // Add center marker (user location)
    const centerGeometry = new THREE.CylinderGeometry(0.8, 0.1, 2, 32);
    const centerMaterial = new THREE.MeshStandardMaterial({ 
      color: 0xff4444,
      metalness: 0.5,
      roughness: 0.2,
    });
    const centerMarker = new THREE.Mesh(centerGeometry, centerMaterial);
    centerMarker.position.set(0, 1, 0);
    centerMarker.castShadow = true;
    groupRef.current.add(centerMarker);

    // Add pulsing ring around center
    const ringGeometry = new THREE.RingGeometry(1, 1.2, 32);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xff4444,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    groupRef.current.add(ring);

    // Animate ring
    const animate = () => {
      if (ring) {
        ring.scale.x = 1 + Math.sin(Date.now() * 0.003) * 0.3;
        ring.scale.y = 1 + Math.sin(Date.now() * 0.003) * 0.3;
        ring.material.opacity = 0.5 - Math.sin(Date.now() * 0.003) * 0.3;
      }
      requestAnimationFrame(animate);
    };
    animate();

    // Add hospital markers with better visuals
    hospitals.forEach((hospital) => {
      const distance = calculateDistance(
        center.lat,
        center.lng,
        hospital.location.lat,
        hospital.location.lng
      );

      if (distance <= 50) { // Only show hospitals within 50 miles
        const scale = 1 - (distance / 50) * 0.5; // Adjusted scale factor
        const angle = calculateAngle(
          center.lat,
          center.lng,
          hospital.location.lat,
          hospital.location.lng
        );

        const x = Math.sin(angle) * (distance / 2);
        const z = Math.cos(angle) * (distance / 2);

        // Create hospital building geometry
        const buildingGeometry = new THREE.BoxGeometry(1.5, 2 * scale, 1.5);
        const buildingMaterial = new THREE.MeshStandardMaterial({
          color: 0x2a9d8f,
          metalness: 0.6,
          roughness: 0.2,
        });
        const building = new THREE.Mesh(buildingGeometry, buildingMaterial);
        building.position.set(x, scale, z);
        building.castShadow = true;
        building.receiveShadow = true;
        groupRef.current.add(building);

        // Add roof
        const roofGeometry = new THREE.ConeGeometry(1, 0.5, 4);
        const roofMaterial = new THREE.MeshStandardMaterial({
          color: 0x264653,
          metalness: 0.4,
          roughness: 0.6,
        });
        const roof = new THREE.Mesh(roofGeometry, roofMaterial);
        roof.position.set(x, 2 * scale + 0.25, z);
        roof.castShadow = true;
        groupRef.current.add(roof);
      }
    });
  }, [center, hospitals]);

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[10, 10, 5]}
        intensity={0.8}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <Grid
        args={[50, 50]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#a0a0a0"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#2a9d8f"
        fadeDistance={50}
        fadeStrength={1}
        followCamera={false}
        infiniteGrid={true}
      />
      <group ref={groupRef} />
    </>
  );
}

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function calculateAngle(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(lat2 * Math.PI / 180);
  const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
           Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos(dLon);
  return Math.atan2(y, x);
}

export default function MapPreview3D({ center, hospitals }: MapPreview3DProps) {
  return (
    <Canvas className="w-full h-full" shadows>
      <PerspectiveCamera makeDefault position={[0, 15, 25]} />
      <OrbitControls 
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={10}
        maxDistance={40}
        maxPolarAngle={Math.PI / 2.5}
      />
      <Scene center={center} hospitals={hospitals} />
    </Canvas>
  );
}