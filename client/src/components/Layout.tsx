import { Link, useLocation } from "wouter";
import { MenuIcon, UserCircle, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useUser } from "@/hooks/use-user";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { motion } from "framer-motion";

const menuItems = [
  { name: "Job Selection", href: "/" },
  { name: "My Schedule", href: "/schedule" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useUser();
  const [location] = useLocation();
  const currentPage = location === "/" ? "Job Selection" : "My Schedule";
  const showBackButton = location !== "/";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="flex h-14 items-center px-4">
          <div className="flex items-center space-x-4">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MenuIcon className="h-5 w-5" />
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
                    <Link key={item.href} href={item.href}>
                      <span 
                        className={cn(
                          "flex items-center px-4 py-3 text-sm font-medium rounded-md transition-colors cursor-pointer",
                          "hover:bg-accent hover:text-accent-foreground",
                          location === item.href 
                            ? "bg-accent text-accent-foreground" 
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
            <Link href="/">
              <span className="flex items-center cursor-pointer">
                <img 
                  src="/giggex-logo.png" 
                  alt="Giggex" 
                  className="h-6 w-auto"
                />
              </span>
            </Link>
          </div>

          {/* Dynamic Navigation Title */}
          <motion.div 
            key={location}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="ml-6 flex items-center"
          >
            {showBackButton && (
              <Button
                variant="ghost"
                size="icon"
                className="mr-2"
                onClick={() => window.history.back()}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
            )}
            <span className="text-sm font-medium">{currentPage}</span>
          </motion.div>

          <div className="ml-auto flex items-center space-x-4">
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={() => logout()}
            >
              <UserCircle className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main>
        <motion.div 
          key={location}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="p-4"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}