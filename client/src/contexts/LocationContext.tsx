import { createContext, useContext, useState, ReactNode } from "react";

type Center = { lat: number; lng: number } | null;

interface LocationContextType {
  center: Center;
  setCenter: (center: Center) => void;
  radius: number;
  setRadius: (radius: number) => void;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

export function LocationProvider({ children, initialCenter, initialRadius }: { 
  children: ReactNode;
  initialCenter: Center;
  initialRadius: number;
}) {
  console.log('LocationProvider initializing with:', { initialCenter, initialRadius }); // Debug log

  const [center, setCenter] = useState<Center>(initialCenter);
  const [radius, setRadius] = useState(initialRadius);

  return (
    <LocationContext.Provider value={{ center, setCenter, radius, setRadius }}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const context = useContext(LocationContext);
  if (context === undefined) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
}