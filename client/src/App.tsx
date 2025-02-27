import { Switch, Route, Redirect } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2 } from "lucide-react";
import { useUser } from "@/hooks/use-user";
import { useMemo, useState } from "react";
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

  // Get user profile only when we have a user
  const { data: profile, isLoading: profileLoading } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile'],
    enabled: !!user?.id,
    onSuccess: (data) => {
      console.log('Profile loaded:', {
        id: data.id,
        preferred_city_id: data.preferred_city_id,
        defaultRadius: data.defaultRadius
      });
    }
  });

  // Get all cities
  const { data: cities = [], isLoading: citiesLoading } = useQuery<City[]>({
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

  // Keep interfaces consistent with database schema
  const shouldSetDataReady = useMemo(() => {
    console.log('Checking data readiness:', {
      hasProfile: !!profile,
      citiesLoaded: cities.length > 0,
      preferredCity: preferredCity?.name || 'none'
    });

    // Changed: Don't require preferredCity to be present
    return !!profile && cities.length > 0;
  }, [profile, cities, preferredCity]);

  // Update data ready state only when we have everything needed
  if (!dataReady && shouldSetDataReady) {
    setDataReady(true);
  }

  if (isLoading || profileLoading || citiesLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  if (!dataReady) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  const initialCenter = preferredCity?.location;
  const initialRadius = Number(profile?.defaultRadius) || 50;

  if (!initialCenter && preferredCity) {
    console.warn('Preferred city found but no location data:', preferredCity);
  }

  return (
    <>
      {user.role === 'nurse' ? (
        <LocationProvider 
          initialCenter={initialCenter || { lat: 40.7128, lng: -74.0060 }} // NYC as fallback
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