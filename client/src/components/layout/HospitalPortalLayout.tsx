import { useUser } from "@/hooks/use-user";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { 
  Building2, 
  Users, 
  FileCheck, 
  ClipboardList, 
  LogOut,
  Settings,
  UserPlus,
  Briefcase
} from "lucide-react";

const roleMenuItems = {
  hospital_admin: [
    { label: "Dashboard", icon: Building2, href: "/hospital/dashboard" },
    { label: "Staff Management", icon: Users, href: "/hospital/staff" },
    { label: "Department Settings", icon: Settings, href: "/hospital/departments" },
  ],
  hospital_recruiter: [
    { label: "Job Listings", icon: Briefcase, href: "/hospital/jobs" },
    { label: "Applications", icon: ClipboardList, href: "/hospital/applications" },
    { label: "Candidate Search", icon: UserPlus, href: "/hospital/candidates" },
  ],
  hospital_credentialler: [
    { label: "Credentials Review", icon: FileCheck, href: "/hospital/credentials" },
    { label: "Requirements", icon: ClipboardList, href: "/hospital/requirements" },
  ],
};

export function HospitalPortalLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useUser();
  const [location, setLocation] = useLocation();

  if (!user) {
    setLocation('/login');
    return null;
  }

  // Redirect nurses to their portal
  if (user.role === 'nurse') {
    setLocation('/nurse');
    return null;
  }

  const menuItems = roleMenuItems[user.role as keyof typeof roleMenuItems] || [];

  const handleLogout = async () => {
    await logout();
    setLocation('/login');
  };

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <div className="w-64 bg-sidebar border-r border-border">
        <div className="h-16 flex items-center px-6 border-b border-border">
          <h1 className="text-lg font-semibold">Giggex Hospital Portal</h1>
        </div>
        <div className="p-4">
          <nav className="space-y-2">
            {menuItems.map((item) => (
              <Button
                key={item.href}
                variant="ghost"
                className="w-full justify-start"
                onClick={() => setLocation(item.href)}
              >
                <item.icon className="mr-2 h-4 w-4" />
                {item.label}
              </Button>
            ))}
          </nav>
        </div>
        <div className="absolute bottom-4 left-4 right-4">
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={handleLogout}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col">
        <header className="h-16 border-b border-border flex items-center px-6">
          <div className="flex-1">
            <h2 className="text-lg font-semibold capitalize">
              {user.role.replace('_', ' ')} Dashboard
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              {user.fullName}
            </span>
          </div>
        </header>
        <main className="flex-1 p-6">
          {children}
        </main>
      </div>
    </div>
  );
}