import { Link, useLocation } from "wouter";
import { MenuIcon, UserCircle } from "lucide-react";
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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="flex h-14 items-center px-4">
          {/* Left: Menu Button and Page Title */}
          <div className="flex items-center gap-4">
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
            <motion.div 
              key={location}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <span className="text-[20px] font-medium">{currentPage}</span>
            </motion.div>
          </div>

          {/* Center: Logo */}
          <div className="flex-1 flex justify-center items-center">
            <Link href="/">
              <span className="flex items-center cursor-pointer">
                <img 
                  src="/giggex-logo.png" 
                  alt="Giggex" 
                  className="h-9 w-auto"
                />
              </span>
            </Link>
          </div>

          {/* Right: User Icon */}
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            onClick={() => logout()}
          >
            <UserCircle className="h-5 w-5" />
          </Button>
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