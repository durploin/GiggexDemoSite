import { useUser } from "@/hooks/use-user";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import {
  Briefcase,
  ClipboardList,
  LogOut,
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

const menuItems = [
  { label: "Job Listings", icon: Briefcase, href: "/hospital/jobs/manage" },
  { label: "Applications", icon: ClipboardList, href: "/hospital/applications" },
];

export function HospitalPortalLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useUser();
  const [location, setLocation] = useLocation();
  const [isOpen, setIsOpen] = React.useState(false);

  const { data: hospital } = useQuery({
    queryKey: ['/api/hospitals', user?.hospitalId],
    queryFn: async ({ queryKey }) => {
      const [_, hospitalId] = queryKey;
      if (!hospitalId) return null;

      const response = await fetch(`/api/hospitals/${hospitalId}`);
      if (!response.ok) {
        console.error('Failed to fetch hospital data:', await response.text());
        return null;
      }
      return response.json();
    },
    enabled: !!user?.hospitalId
  });

  if (!user) {
    setLocation("/login");
    return null;
  }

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
      <header className="border-b sticky top-0 bg-background z-50">
        <div className="flex h-14 items-center px-2 md:px-4">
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
                </div>
                <nav className="flex flex-col p-2">
                  {menuItems.map((item) => (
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
            <span className="ml-4 text-sm font-medium">
              {user?.hospitalId 
                ? (hospital 
                    ? `Job Listings for ${hospital.name}` 
                    : 'Loading hospital information...')
                : 'Job Listings'}
            </span>
          </div>

          <div className="flex-1 flex justify-center">
            <Link href="/hospital/jobs/manage">
              <img
                src="/giggex-logo.png"
                alt="Giggex"
                className="h-10 md:h-[54px] w-auto"
              />
            </Link>
          </div>

          <div className="flex flex-1 items-center justify-end gap-3">
            {user && (
              <span className="text-sm text-muted-foreground hidden md:inline-block">
                {user.fullName}
                {user.hospitalId && (
                  <div className="text-xs">
                    {hospital ? hospital.name : 'Loading hospital...'}
                  </div>
                )}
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

      <main className="flex-1 overflow-y-auto">
        <div className="p-4 min-h-full">
          {children}
        </div>
      </main>
    </div>
  );
}