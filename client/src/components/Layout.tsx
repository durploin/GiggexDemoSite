import { Link } from "wouter";
import { MenuIcon, UserCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useUser } from "@/hooks/use-user";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";

const menuItems = [
  { name: "Job Selection", href: "/" },
  { name: "My Schedule", href: "/schedule" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useUser();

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
                          window.location.pathname === item.href 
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
        {/* Breadcrumb */}
        <div className="border-b px-4 py-2">
          <nav className="text-sm text-muted-foreground">
            {window.location.pathname === "/" ? "Job Selection" : "My Schedule"}
          </nav>
        </div>
        <div className="p-4">
          {children}
        </div>
      </main>
    </div>
  );
}