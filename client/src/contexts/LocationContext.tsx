import { createContext, useContext, useState, useEffect, ReactNode } from "react";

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
  console.log('LocationProvider initializing with:', { initialCenter, initialRadius });

  const [center, setCenter] = useState<Center>(null);
  const [radius, setRadius] = useState(initialRadius);

  // Only set center when we have valid coordinates
  useEffect(() => {
    if (initialCenter?.lat && initialCenter?.lng) {
      console.log('Setting initial center:', initialCenter);
      setCenter(initialCenter);
    }
  }, [initialCenter]);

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