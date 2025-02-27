import { Switch, Route, Redirect } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2 } from "lucide-react";
import { useUser } from "@/hooks/use-user";
import { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { LocationProvider } from "@/contexts/LocationContext";
import AuthPage from "@/pages/AuthPage";
import ProfilePage from "@/pages/ProfilePage";
import Home from "@/pages/Home";
import JobManagementPage from "@/pages/JobManagementPage";
import ApplicationsPage from "@/pages/ApplicationsPage";
import JobApplicantsPage from "@/pages/JobApplicantsPage";
import MyCredentialsPage from "@/pages/MyCredentialsPage";
import Documents from "@/pages/Documents";
import TestPage from "@/pages/TestPage";
import SchedulePage from "@/pages/SchedulePage";
import { HospitalPortalLayout } from "@/components/layout/HospitalPortalLayout";
import { NursePortalLayout } from "@/components/layout/NursePortalLayout";
import ScrollToTop from "@/components/ScrollToTop";
import ContractsPage from "@/pages/ContractsPage";
import InvoicesPage from "@/pages/InvoicesPage";

interface UserProfile {
  id: number;
  preferred_city_id?: number;
  defaultRadius?: number;
  role: string;
}

interface City {
  id: number;
  name: string;
  location: {
    lat: number;
    lng: number;
  };
}

function App() {
  const { user, isLoading } = useUser();
  const [dataReady, setDataReady] = useState(false);

  // Get user profile
  const { data: profile } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile'],
    enabled: !!user
  });

  // Get all cities
  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ['/api/cities'],
    enabled: true
  });

  // Find preferred city using proper number type handling
  const preferredCity = useMemo(() => {
    if (!profile?.preferred_city_id || !cities.length) {
      console.log('Missing data for city lookup:', { 
        preferred_city_id: profile?.preferred_city_id, 
        cities_length: cities.length 
      });
      return null;
    }

    const profileCityId = Number(profile.preferred_city_id);
    const city = cities.find(city => Number(city.id) === profileCityId);

    console.log('City lookup result:', {
      profileCityId,
      foundCity: city ? { id: city.id, name: city.name } : null
    });

    return city;
  }, [profile?.preferred_city_id, cities]);

  // Only set data ready when we have all required data
  useEffect(() => {
    console.log('Checking data readiness:', {
      hasProfile: !!profile,
      citiesLoaded: cities.length > 0,
    });

    if (profile && cities.length > 0) {
      setDataReady(true);
    }
  }, [profile, cities]);

  // Show loading spinner while checking auth state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  // If there's no authenticated user, show auth page
  if (!user) {
    return <AuthPage />;
  }

  // Show loading spinner while waiting for data
  if (!dataReady) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  console.log('Initializing location with:', {
    preferredCity: preferredCity ? { id: preferredCity.id, name: preferredCity.name } : null,
    defaultRadius: profile?.defaultRadius
  });

  // Get center coordinates from preferred city
  const initialCenter = preferredCity?.location;
  const initialRadius = Number(profile?.defaultRadius) || 50;

  if (!initialCenter) {
    console.warn('No initial center found - check city lookup!');
  }

  // Show appropriate layout based on user role
  return (
    <>
      {user.role === 'nurse' ? (
        <LocationProvider 
          initialCenter={initialCenter || { lat: 40.7128, lng: -73.9060 }} 
          initialRadius={initialRadius}
        >
          <NursePortalLayout>
            <ScrollToTop />
            <Switch>
              <Route path="/applications" component={ApplicationsPage} />
              <Route path="/schedule" component={SchedulePage} />
              <Route path="/contracts" component={ContractsPage} />
              <Route path="/invoices" component={InvoicesPage} />
              <Route path="/profile" component={ProfilePage} />
              <Route path="/credentials" component={MyCredentialsPage} />
              <Route path="/documents" component={Documents} />
              <Route path="/test" component={TestPage} />
              <Route path="/" component={Home} />
              <Route>
                <Redirect to="/" />
              </Route>
            </Switch>
          </NursePortalLayout>
        </LocationProvider>
      ) : (
        <HospitalPortalLayout>
          <ScrollToTop />
          <Switch>
            <Route path="/hospital/jobs/manage" component={JobManagementPage} />
            <Route path="/hospital/jobs/:jobId/applicants" component={JobApplicantsPage} />
            <Route path="/profile" component={ProfilePage} />
            <Route path="/">
              <Redirect to="/hospital/jobs/manage" />
            </Route>
            <Route component={NotFound} />
          </Switch>
        </HospitalPortalLayout>
      )}
    </>
  );
}

// fallback 404 not found page
function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h1 className="text-2xl font-bold text-gray-900">404 Page Not Found</h1>
          </div>

          <p className="mt-4 text-sm text-gray-600">
            The page you're looking for doesn't exist.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default App;