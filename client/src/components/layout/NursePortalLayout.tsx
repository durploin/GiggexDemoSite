import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Menu, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useUser } from "@/hooks/use-user";

interface Props {
  children: ReactNode;
}

export function NursePortalLayout({ children }: Props) {
  const { logout } = useUser();
  const [, navigate] = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b">
        <div className="flex h-16 items-center px-4 gap-4">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="shrink-0">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-56 p-0">
              <div className="space-y-4 py-4">
                <div className="px-3 py-2">
                  <h2 className="mb-2 px-4 text-lg font-semibold">Navigation</h2>
                  <div className="space-y-1">
                    <Link href="/">
                      <a className={cn(
                        "w-full flex items-center rounded-md p-2",
                        "text-sm font-medium hover:bg-accent hover:text-accent-foreground"
                      )}>
                        Job Search
                      </a>
                    </Link>
                    <Link href="/applications">
                      <a className={cn(
                        "w-full flex items-center rounded-md p-2",
                        "text-sm font-medium hover:bg-accent hover:text-accent-foreground"
                      )}>
                        My Applications
                      </a>
                    </Link>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          <div className="flex-1">
            <Link href="/">
              <a className="flex items-center gap-2 font-semibold text-lg">
                Giggex
              </a>
            </Link>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            className="shrink-0"
          >
            <LogOut className="h-5 w-5" />
            <span className="sr-only">Log out</span>
          </Button>
        </div>
      </header>
      <main className="flex-1 p-4">
        {children}
      </main>
    </div>
  );
}