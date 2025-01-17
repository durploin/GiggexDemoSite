import { useEffect, useRef } from 'react';
import { useThree, Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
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

    // Create ground plane
    const groundGeometry = new THREE.PlaneGeometry(50, 50);
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: 0x264653,
      metalness: 0.1,
      roughness: 0.8,
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    groupRef.current.add(ground);

    // Add center marker (user location)
    const centerGeometry = new THREE.CylinderGeometry(0.5, 0.5, 2, 32);
    const centerMaterial = new THREE.MeshStandardMaterial({ color: 0xe76f51 });
    const centerMarker = new THREE.Mesh(centerGeometry, centerMaterial);
    centerMarker.position.set(0, 1, 0);
    groupRef.current.add(centerMarker);

    // Add hospital markers
    hospitals.forEach((hospital) => {
      const distance = calculateDistance(
        center.lat,
        center.lng,
        hospital.location.lat,
        hospital.location.lng
      );

      if (distance <= 50) { // Only show hospitals within 50 miles
        const scale = 1 - (distance / 50); // Scale based on distance
        const angle = calculateAngle(
          center.lat,
          center.lng,
          hospital.location.lat,
          hospital.location.lng
        );

        const x = Math.sin(angle) * (distance / 2);
        const z = Math.cos(angle) * (distance / 2);

        const hospitalGeometry = new THREE.BoxGeometry(1, 2 * scale, 1);
        const hospitalMaterial = new THREE.MeshStandardMaterial({ color: 0x2a9d8f });
        const hospitalMarker = new THREE.Mesh(hospitalGeometry, hospitalMaterial);
        hospitalMarker.position.set(x, 1 * scale, z);
        groupRef.current.add(hospitalMarker);
      }
    });
  }, [center, hospitals]);

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1} />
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
    <Canvas className="w-full h-full">
      <PerspectiveCamera makeDefault position={[0, 20, 20]} />
      <OrbitControls 
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={5}
        maxDistance={50}
      />
      <Scene center={center} hospitals={hospitals} />
    </Canvas>
  );
}