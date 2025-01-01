import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocation } from "wouter";

export function NavTabs() {
  const [location, setLocation] = useLocation();
  
  return (
    <Tabs value={location} className="w-full" onValueChange={setLocation}>
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="/">Available Jobs</TabsTrigger>
        <TabsTrigger value="/applications">My Applications</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
