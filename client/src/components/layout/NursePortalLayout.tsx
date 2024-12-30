import { ReactNode } from "react";
import { Link } from "wouter";
import { Menu, User, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useUser } from "@/hooks/use-user";

interface Props {
  children: ReactNode;
}

export function NursePortalLayout({ children }: Props) {
  const { user, logout } = useUser();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 max-w-screen-2xl items-center">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="mr-2">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[240px] p-0">
              <div className="px-4 py-2 border-b">
                <Link href="/" className="flex items-center space-x-2">
                  <span className="font-bold">Giggex</span>
                </Link>
              </div>
              <div className="py-4">
                <nav className="flex flex-col space-y-1">
                  <Link href="/">
                    <a className={cn(
                      "flex items-center px-4 py-2 hover:bg-accent hover:text-accent-foreground",
                      "text-sm font-medium"
                    )}>
                      Job Search
                    </a>
                  </Link>
                  <Link href="/applications">
                    <a className={cn(
                      "flex items-center px-4 py-2 hover:bg-accent hover:text-accent-foreground",
                      "text-sm font-medium"
                    )}>
                      My Applications
                    </a>
                  </Link>
                  <Link href="/profile">
                    <a className={cn(
                      "flex items-center px-4 py-2 hover:bg-accent hover:text-accent-foreground",
                      "text-sm font-medium"
                    )}>
                      Profile Settings
                    </a>
                  </Link>
                </nav>
              </div>
            </SheetContent>
          </Sheet>

          <Link href="/">
            <a className="mr-6 flex items-center space-x-2">
              <span className="hidden font-bold sm:inline-block">
                Giggex Travel Nurse
              </span>
            </a>
          </Link>

          <div className="flex flex-1 items-center justify-end">
            <Button
              variant="ghost"
              size="icon"
              className="mr-2"
              onClick={() => logout()}
            >
              <User className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
