import { Switch, Route, Redirect } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2 } from "lucide-react";
import Home from "@/pages/Home";
import AuthPage from "@/pages/AuthPage";
import { useUser } from "@/hooks/use-user";
import { HospitalPortalLayout } from "@/components/layout/HospitalPortalLayout";
import { NursePortalLayout } from "@/components/layout/NursePortalLayout";
import JobManagementPage from "@/pages/JobManagementPage";
import ApplicationsPage from "@/pages/ApplicationsPage";
import JobApplicantsPage from "@/pages/JobApplicantsPage";
import ProfilePage from "@/pages/ProfilePage";
import MyCredentialsPage from "@/pages/MyCredentialsPage";
import ScrollToTop from "@/components/ScrollToTop";
import { LocationProvider } from "@/contexts/LocationContext";
import JobListings from "@/pages/JobListings";

// NYC coordinates as fallback
const DEFAULT_CENTER = { lat: 40.7128, lng: -73.9060 };
const DEFAULT_RADIUS = 50;

function App() {
  const { user, isLoading } = useUser();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  return (
    <Switch>
      <Route path="/job-listings" component={JobListings} />
      {!user ? (
        <Route component={AuthPage} />
      ) : user.role === 'nurse' ? (
        <LocationProvider initialCenter={DEFAULT_CENTER} initialRadius={DEFAULT_RADIUS}>
          <NursePortalLayout>
            <ScrollToTop />
            <Switch>
              <Route path="/applications" component={ApplicationsPage} />
              <Route path="/profile" component={ProfilePage} />
              <Route path="/credentials" component={MyCredentialsPage} />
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
            <Route path="/hospital/applications" component={JobApplicantsPage} />
            <Route path="/">
              <Redirect to="/hospital/jobs/manage" />
            </Route>
            <Route>
              <Redirect to="/hospital/jobs/manage" />
            </Route>
          </Switch>
        </HospitalPortalLayout>
      )}
      <Route component={NotFound} />
    </Switch>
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
            Did you forget to add the page to the router?
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default App;