import { Switch, Route, Redirect } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2 } from "lucide-react";
import { useUser } from "@/hooks/use-user";
import AuthPage from "@/pages/AuthPage";
import ProfilePage from "@/pages/ProfilePage";
import Home from "@/pages/Home";
import { HospitalPortalLayout } from "@/components/layout/HospitalPortalLayout";
import { NursePortalLayout } from "@/components/layout/NursePortalLayout";
import ScrollToTop from "@/components/ScrollToTop";
import { LocationProvider } from "@/contexts/LocationContext";
import { useQuery } from "@tanstack/react-query";

interface UserProfile {
  id: number;
  preferred_city_id: number | null;
  defaultRadius: number;
}

function App() {
  const { user, isLoading: isLoadingUser } = useUser();

  // Load profile data
  const { data: profile, isLoading: isLoadingProfile } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile'],
    enabled: !!user?.id
  });

  // Load city location only if we have a preferred city
  const { data: cityLocation, isLoading: isLoadingCity } = useQuery({
    queryKey: ['/api/cities/location', profile?.preferred_city_id],
    enabled: !!profile?.preferred_city_id,
  });

  // Wait for all required data to load
  if (isLoadingUser || isLoadingProfile || (profile?.preferred_city_id && isLoadingCity)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <>
      {user.role === 'nurse' ? (
        <LocationProvider 
          initialCenter={cityLocation?.location || null}
          initialRadius={profile?.defaultRadius || 50}
        >
          <NursePortalLayout>
            <ScrollToTop />
            <Switch>
              <Route path="/profile" component={ProfilePage} />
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