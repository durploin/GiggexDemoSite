import { Link, useLocation } from "wouter";
import { MenuIcon, UserCircle, LogOut, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useUser } from "@/hooks/use-user";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";

const menuItems = [
  { name: "Job Listings", href: "/" },
  { name: "Preferences", href: "/profile" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useUser();
  const [location, navigate] = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  const currentPage = location === "/" 
    ? "Job Listings"
    : location === "/applications"
    ? "My Schedule"
    : location === "/account"
    ? "My Account"
    : "Preferences";

  const handleNavigation = (href: string) => {
    setIsOpen(false);
    navigate(href);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b sticky top-0 bg-background z-50">
        <div className="flex h-14 items-center px-4">
          <div className="flex flex-1 items-center">
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
              <SheetTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="h-8 w-8"
                >
                  <MenuIcon className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[300px]">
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
                          "flex items-center px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground rounded-md",
                          location === item.href && "bg-accent text-accent-foreground"
                        )}
                      >
                        {item.name}
                      </span>
                    </Link>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
            <span className="ml-4 text-sm font-medium">{currentPage}</span>
          </div>

          {/* Center Logo */}
          <div className="flex-1 flex justify-center">
            <Link href="/">
              <img 
                src="/giggex-logo.png" 
                alt="Giggex" 
                className="h-8 w-auto" 
              />
            </Link>
          </div>

          {/* Right Section */}
          <div className="flex-1 flex items-center justify-end gap-2">
            {user?.fullName && (
              <span className="text-sm text-muted-foreground hidden md:inline-block">
                {user.fullName}
              </span>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                >
                  <UserCircle className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleNavigation("/account")}>
                  <User className="h-4 w-4 mr-2" />
                  My Account
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => logout()}>
                  <LogOut className="h-4 w-4 mr-2" />
                  Log Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={location}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}