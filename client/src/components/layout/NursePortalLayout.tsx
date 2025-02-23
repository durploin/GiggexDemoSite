import { useUser } from "@/hooks/use-user";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Building2,
  FileCheck,
  LogOut,
  MenuIcon,
  UserCircle,
  User,
  Briefcase,
  ClipboardList,
  Settings,
  Award,
  FileText,
  TestTube,
  Calendar,
  ScrollText,
  Receipt // Added icons for Contracts and Invoices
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
import React, { useEffect } from "react";

const menuItems = [
  { label: "Job Search", icon: Briefcase, href: "/" },
  { label: "My Applications", icon: ClipboardList, href: "/applications" },
  { label: "My Schedule", icon: Calendar, href: "/schedule" },
  { label: "My Contracts", icon: ScrollText, href: "/contracts" },
  { label: "My Invoices", icon: Receipt, href: "/invoices" },
  { label: "My Documents", icon: FileText, href: "/documents" },
  { label: "My Credentials", icon: Award, href: "/credentials" },
  { label: "Preferences", icon: Settings, href: "/profile" },
  { label: "Test Page", icon: TestTube, href: "/test" }
];

export function NursePortalLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useUser();
  const [location, setLocation] = useLocation();
  const [isOpen, setIsOpen] = React.useState(false);

  const currentItem = menuItems.find(item => location === item.href);
  const currentPage = currentItem?.label || "Job Search";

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
                  data-menu-trigger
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
            <span className="ml-4 text-sm font-medium">{currentPage}</span>
          </div>

          {/* Center: Logo */}
          <div className="flex-1 flex justify-center items-center">
            <Link href="/">
              <span className="flex items-center cursor-pointer">
                <img
                  src="/giggex-logo.png"
                  alt="Giggex"
                  className="h-10 md:h-[54px] w-auto"
                />
              </span>
            </Link>
          </div>

          {/* Right section: User menu */}
          <div className="flex flex-1 items-center justify-end gap-3">
            {user?.fullName && (
              <span className="text-sm text-muted-foreground hidden md:inline-block">
                Logged in as {user.fullName}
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
                <DropdownMenuItem onClick={() => handleNavigation("/profile")}>
                  <User className="h-4 w-4 mr-1" />
                  Preferences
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