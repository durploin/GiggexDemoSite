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
import { useState, useEffect } from "react";

const menuItems = [
  { name: "Job Selection", href: "/" },
  { name: "My Schedule", href: "/applications" },
  { name: "My Profile", href: "/profile" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useUser();
  const [location, navigate] = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  const currentPage = location === "/" 
    ? "Job Selection" 
    : location === "/applications"
    ? "My Schedule"
    : location === "/account"
    ? "My Account"
    : "My Profile";

  // Reset scroll position when location changes
  useEffect(() => {
    const mainContent = document.querySelector('main');
    if (mainContent) {
      mainContent.scrollTop = 0;
    }
  }, [location]);

  const handleNavigation = (href: string) => {
    // Reset scroll before navigation
    const mainContent = document.querySelector('main');
    if (mainContent) {
      mainContent.scrollTop = 0;
    }
    setIsOpen(false);
    navigate(href);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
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
                          "hover:bg-primary hover:text-primary-foreground",
                          location === item.href 
                            ? "bg-primary text-primary-foreground" 
                            : "text-muted-foreground"
                        )}
                      >
                        {item.name}
                      </span>
                    </Link>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
            <motion.div 
              key={location}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="ml-2"
            >
              <span className="text-[15px] font-medium">{currentPage}</span>
            </motion.div>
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

          {/* Right Section */}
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
                <DropdownMenuItem onClick={() => handleNavigation("/account")}>
                  <User className="h-4 w-4 mr-1" />
                  My Account
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => logout()}>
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
        <AnimatePresence mode="wait">
          <motion.div 
            key={location}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="p-4 min-h-full"
            onAnimationComplete={() => {
              const mainContent = document.querySelector('main');
              if (mainContent) {
                mainContent.scrollTop = 0;
              }
            }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}