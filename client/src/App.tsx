import { Switch, Route, Redirect } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import Home from "@/pages/Home";
import AuthPage from "@/pages/AuthPage";
import { useUser } from "@/hooks/use-user";
import { HospitalPortalLayout } from "@/components/layout/HospitalPortalLayout";
import { NursePortalLayout } from "@/components/layout/NursePortalLayout";
import { AdminPortalLayout } from "@/components/layout/AdminPortalLayout";
import JobManagementPage from "@/pages/JobManagementPage";
import JobApplicantsPage from "@/pages/JobApplicantsPage";
import ApplicationsPage from "@/pages/ApplicationsPage";
import ProfilePage from "@/pages/ProfilePage";
import { Loader2 } from "lucide-react";

function App() {
  const { user, isLoading } = useUser();

  console.log('App render - Current user:', { 
    id: user?.id,
    username: user?.username,
    role: user?.role
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  if (!user) {
    console.log('No user found, showing auth page');
    return <AuthPage />;
  }

  // Admin Portal
  if (user.role === 'admin') {
    console.log('Routing to Admin Portal');
    return (
      <AdminPortalLayout>
        <Switch>
          <Route path="/admin/dashboard">
            {/* TODO: Add AdminDashboardPage component */}
            <div>Admin Dashboard</div>
          </Route>
          <Route path="/admin/jobs">
            <JobManagementPage />
          </Route>
          <Route path="/admin/jobs/:jobId/applicants">
            <JobApplicantsPage />
          </Route>
          <Route path="/admin/users">
            {/* TODO: Add UserManagementPage component */}
            <div>User Management</div>
          </Route>
          <Route path="/admin/hospitals">
            {/* TODO: Add HospitalManagementPage component */}
            <div>Hospital Management</div>
          </Route>
          <Route path="/admin/settings">
            {/* TODO: Add AdminSettingsPage component */}
            <div>System Settings</div>
          </Route>
          <Route path="/">
            <Redirect to="/admin/dashboard" />
          </Route>
          <Route>
            <NotFound />
          </Route>
        </Switch>
      </AdminPortalLayout>
    );
  }

  // Nurse Portal
  if (user.role === 'nurse') {
    console.log('Routing to Nurse Portal');
    return (
      <NursePortalLayout>
        <Switch>
          <Route path="/jobs">
            <Home />
          </Route>
          <Route path="/applications">
            <ApplicationsPage />
          </Route>
          <Route path="/profile">
            <ProfilePage />
          </Route>
          <Route path="/">
            <Redirect to="/jobs" />
          </Route>
          <Route>
            <NotFound />
          </Route>
        </Switch>
      </NursePortalLayout>
    );
  }

  // Hospital Staff Portal
  const hospitalRoles = ['hospital_admin', 'hospital_recruiter', 'hospital_credentialler'] as const;
  type HospitalRole = typeof hospitalRoles[number];

  if (hospitalRoles.includes(user.role as HospitalRole)) {
    console.log('Routing to Hospital Portal');
    return (
      <HospitalPortalLayout>
        <Switch>
          <Route path="/hospital/jobs">
            <JobManagementPage />
          </Route>
          <Route path="/hospital/jobs/:jobId/applicants">
            <JobApplicantsPage />
          </Route>
          <Route path="/hospital/applications">
            <ApplicationsPage />
          </Route>
          <Route path="/profile">
            <ProfilePage />
          </Route>
          <Route path="/">
            <Redirect to="/hospital/jobs" />
          </Route>
          <Route>
            <NotFound />
          </Route>
        </Switch>
      </HospitalPortalLayout>
    );
  }

  // Invalid role fallback
  console.error('Invalid user role detected:', user.role);
  return (
    <div className="w-full flex items-center justify-center">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h1 className="text-2xl font-bold text-gray-900">Invalid Role</h1>
          </div>
          <p className="mt-4 text-sm text-gray-600">
            Your user account has an invalid role ({user.role || 'unknown'}). Please contact support.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// fallback 404 not found page
function NotFound() {
  return (
    <div className="w-full flex items-center justify-center">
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