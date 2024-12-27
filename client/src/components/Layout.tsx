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
        <div className="flex h-16 items-center px-4">
          <div className="flex items-center space-x-4">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden">
                  <MenuIcon className="h-6 w-6" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64">
                <nav className="flex flex-col space-y-2 mt-4">
                  {menuItems.map((item) => (
                    <Link key={item.href} href={item.href}>
                      <a className="px-2 py-1 text-sm font-medium text-muted-foreground hover:text-primary">
                        {item.name}
                      </a>
                    </Link>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
            <Link href="/">
              <a>
                <img 
                  src="/giggex-logo.png" 
                  alt="Giggex" 
                  className="h-8"
                />
              </a>
            </Link>
          </div>
          <div className="ml-auto flex items-center space-x-4">
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={() => logout()}
            >
              <UserCircle className="h-6 w-6" />
            </Button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar - hidden on mobile */}
        <aside className="hidden lg:block w-64 border-r min-h-[calc(100vh-4rem)]">
          <nav className="flex flex-col space-y-2 p-4">
            {menuItems.map((item) => (
              <Link key={item.href} href={item.href}>
                <a className="px-2 py-1 text-sm font-medium text-muted-foreground hover:text-primary">
                  {item.name}
                </a>
              </Link>
            ))}
          </nav>
        </aside>

        {/* Main content */}
        <main className="flex-1">
          {/* Breadcrumb */}
          <div className="border-b px-4 py-2">
            <nav className="text-sm text-muted-foreground">
              Job Selection
            </nav>
          </div>
          <div className="p-4">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
