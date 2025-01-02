import { Switch, Route, Redirect } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2 } from "lucide-react";
import Home from "@/pages/Home";
import AuthPage from "@/pages/AuthPage";
import { useUser } from "@/hooks/use-user";
import { HospitalPortalLayout } from "@/components/layout/HospitalPortalLayout";
import { NursePortalLayout } from "@/components/layout/NursePortalLayout";
import JobManagementPage from "@/pages/JobManagementPage";
import ApplicationsPage from "@/pages/ApplicationsPage"; // Changed from JobApplicantsPage
import JobApplicantsPage from "@/pages/JobApplicantsPage"; // Added for hospital portal
import ProfilePage from "@/pages/ProfilePage";
import ScrollToTop from "@/components/ScrollToTop";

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

  // If user is a nurse, show nurse portal with Job Search as default
  if (user.role === 'nurse') {
    return (
      <NursePortalLayout>
        <ScrollToTop />
        <Switch>
          <Route path="/applications" component={ApplicationsPage} />
          <Route path="/profile" component={ProfilePage} />
          <Route path="/" component={Home} />
          <Route>
            <Redirect to="/" />
          </Route>
        </Switch>
      </NursePortalLayout>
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