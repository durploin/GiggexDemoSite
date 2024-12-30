import { Switch, Route } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2 } from "lucide-react";
import Home from "@/pages/Home";
import AuthPage from "@/pages/AuthPage";
import { useUser } from "@/hooks/use-user";
import { HospitalPortalLayout } from "@/components/layout/HospitalPortalLayout";
import { NursePortalLayout } from "@/components/layout/NursePortalLayout";
import JobManagementPage from "@/pages/JobManagementPage";
import JobApplicantsPage from "@/pages/JobApplicantsPage";

// Hospital Portal Pages
const HospitalDashboard = () => (
  <div className="p-4">
    <h1 className="text-2xl font-bold mb-4">Hospital Dashboard</h1>
    {/* Add dashboard content */}
  </div>
);

const HospitalStaff = () => (
  <div className="p-4">
    <h1 className="text-2xl font-bold mb-4">Staff Management</h1>
    {/* Add staff management content */}
  </div>
);

const HospitalDepartments = () => (
  <div className="p-4">
    <h1 className="text-2xl font-bold mb-4">Department Settings</h1>
    {/* Add department settings content */}
  </div>
);

const Applications = () => (
  <div className="p-4">
    <h1 className="text-2xl font-bold mb-4">Applications</h1>
    {/* Add applications content */}
  </div>
);

const CandidateSearch = () => (
  <div className="p-4">
    <h1 className="text-2xl font-bold mb-4">Candidate Search</h1>
    {/* Add candidate search content */}
  </div>
);

const CredentialsReview = () => (
  <div className="p-4">
    <h1 className="text-2xl font-bold mb-4">Credentials Review</h1>
    {/* Add credentials review content */}
  </div>
);

const Requirements = () => (
  <div className="p-4">
    <h1 className="text-2xl font-bold mb-4">Requirements</h1>
    {/* Add requirements content */}
  </div>
);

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

  // If user is a nurse, show nurse portal
  if (user.role === 'nurse') {
    return (
      <NursePortalLayout>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/applications" component={Applications} />
          <Route component={NotFound} />
        </Switch>
      </NursePortalLayout>
    );
  }

  // For hospital staff, show hospital portal with appropriate layout
  return (
    <HospitalPortalLayout>
      <Switch>
        <Route path="/hospital/dashboard" component={HospitalDashboard} />
        <Route path="/hospital/staff" component={HospitalStaff} />
        <Route path="/hospital/departments" component={HospitalDepartments} />
        <Route path="/hospital/jobs/manage" component={JobManagementPage} />
        <Route path="/hospital/jobs/:jobId/applicants" component={JobApplicantsPage} />
        <Route path="/hospital/applications" component={Applications} />
        <Route path="/hospital/candidates" component={CandidateSearch} />
        <Route path="/hospital/credentials" component={CredentialsReview} />
        <Route path="/hospital/requirements" component={Requirements} />
        <Route path="/" component={HospitalDashboard} />
        <Route component={NotFound} />
      </Switch>
    </HospitalPortalLayout>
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