import { useUser } from "@/hooks/use-user";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  Users,
  FileCheck,
  ClipboardList,
  LogOut,
  Settings,
  UserPlus,
  Briefcase,
  MenuIcon,
  UserCircle,
  User,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import React from "react";

const menuItems = {
  hospital_admin: [
    { label: "Dashboard", icon: Building2, href: "/hospital/dashboard" },
    { label: "Staff Management", icon: Users, href: "/hospital/staff" },
    { label: "Department Settings", icon: Settings, href: "/hospital/departments" },
  ],
  hospital_recruiter: [
    { label: "Manage Jobs", icon: Briefcase, href: "/hospital/jobs/manage" },
    { label: "Applications", icon: ClipboardList, href: "/hospital/applications" },
    { label: "Candidate Search", icon: UserPlus, href: "/hospital/candidates" },
  ],
  hospital_credentialler: [
    { label: "Dashboard", icon: Building2, href: "/hospital/dashboard" },
    { label: "Credentials Review", icon: FileCheck, href: "/hospital/credentials" },
    { label: "Requirements", icon: ClipboardList, href: "/hospital/requirements" },
  ],
};

export function HospitalPortalLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useUser();
  const [location, setLocation] = useLocation();
  const [isOpen, setIsOpen] = React.useState(false);

  // Fetch hospital information with debug logging
  const { data: hospitalInfo } = useQuery({
    queryKey: ['/api/hospitals', user?.hospitalId],
    queryFn: async () => {
      if (!user?.hospitalId) return null;
      const response = await fetch(`/api/hospitals/${user.hospitalId}`, {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error(`Failed to fetch hospital info: ${response.status}`);
      }
      return response.json();
    },
    enabled: !!user?.hospitalId
  });

  if (!user) {
    setLocation("/login");
    return null;
  }

  // For testing purposes, force the role to be hospital_recruiter
  const role = 'hospital_recruiter';
  const currentMenuItems = menuItems[role] || [];
  const currentItem = currentMenuItems.find(item => location === item.href);
  const currentPage = currentItem?.label || "Dashboard";

  const handleNavigation = (href: string) => {
    setIsOpen(false);
    setLocation(href);
  };

  const handleLogout = async () => {
    await logout();
    setLocation("/login");
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b sticky top-0 bg-background z-50">
        <div className="flex h-14 items-center px-2 md:px-4">
          {/* Left section: Hamburger menu and current page title */}
          <div className="flex flex-1 items-center">
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  className="h-8 w-8 bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  <MenuIcon className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[85vw] max-w-[300px] p-0">
                <div className="border-b p-4">
                  <img
                    src="/giggex-logo.png"
                    alt="Giggex"
                    className="h-8 w-auto"
                  />
                  {hospitalInfo && (
                    <p className="text-sm text-muted-foreground mt-2">
                      {hospitalInfo.name}
                    </p>
                  )}
                </div>
                <nav className="flex flex-col p-2">
                  {currentMenuItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => handleNavigation(item.href)}
                    >
                      <span
                        className={cn(
                          "flex items-center px-4 py-3 text-sm font-medium rounded-md transition-colors cursor-pointer",
                          "hover:bg-secondary hover:text-secondary-foreground",
                          location === item.href
                            ? "bg-secondary text-secondary-foreground"
                            : "text-muted-foreground"
                        )}
                      >
                        <item.icon className="mr-2 h-4 w-4" />
                        {item.label}
                      </span>
                    </Link>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
            <span className="ml-4 text-sm font-medium">{currentPage}</span>
          </div>

          {/* Center: Hospital Name and Logo */}
          <div className="flex-1 flex justify-center items-center gap-3">
            <Link href="/hospital/jobs/manage">
              <span className="flex items-center cursor-pointer">
                <img
                  src="/giggex-logo.png"
                  alt="Giggex"
                  className="h-10 md:h-[54px] w-auto"
                />
              </span>
            </Link>
            {hospitalInfo && (
              <div className="hidden md:flex flex-col items-start">
                <span className="text-xs text-muted-foreground">Hospital Portal</span>
                <span className="text-sm font-semibold">{hospitalInfo.name}</span>
              </div>
            )}
          </div>

          {/* Right section: User menu */}
          <div className="flex flex-1 items-center justify-end gap-3">
            {user?.fullName && (
              <span className="text-sm text-muted-foreground hidden md:inline-block">
                {user.fullName}
              </span>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  className="h-8 w-8 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  <UserCircle className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleNavigation("/account")}>
                  <User className="h-4 w-4 mr-1" />
                  My Account
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut className="h-4 w-4 mr-1" />
                  Log Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <div className="p-4 min-h-full">
          {children}
        </div>
      </main>
    </div>
  );
}