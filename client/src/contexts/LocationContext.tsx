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
  const [center, setCenter] = useState<Center>(null);
  const [radius, setRadius] = useState(initialRadius);

  // Set center when initialCenter has valid coordinates
  useEffect(() => {
    if (initialCenter?.lat !== undefined && initialCenter?.lng !== undefined) {
      console.log('LocationProvider: Setting initial center to:', initialCenter);
      setCenter(initialCenter);
    } else {
      console.log('LocationProvider: No valid initial center provided');
      setCenter(null);
    }
  }, [initialCenter?.lat, initialCenter?.lng]);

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