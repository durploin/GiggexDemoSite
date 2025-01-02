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

  if (!user) {
    return <AuthPage />;
  }

  // Get initial location from user preferences or defaults
  const initialCenter = user.defaultLocation
    ? { lat: user.defaultLocation.lat, lng: user.defaultLocation.lng }
    : DEFAULT_CENTER;
  const initialRadius = user.defaultRadius || DEFAULT_RADIUS;

  // If user is a nurse, show nurse portal with Job Search as default
  if (user.role === 'nurse') {
    return (
      <LocationProvider initialCenter={initialCenter} initialRadius={initialRadius}>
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
    );
  }

  // For hospital staff, redirect to job listings by default
  return (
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
  );
}

export default App;