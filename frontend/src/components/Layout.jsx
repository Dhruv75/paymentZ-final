import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Wallet, LayoutDashboard, Receipt, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { initials } from "../utils/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/history", label: "History", icon: Receipt, end: false },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/signin");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-card/80 backdrop-blur-md">
        <div className="container flex h-16 items-center gap-6">
          <NavLink to="/" className="flex items-center gap-2 font-semibold">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wallet className="size-4" />
            </span>
            <span className="text-[15px] tracking-tight">PaymentZ</span>
          </NavLink>

          <nav className="flex flex-1 items-center gap-1">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  )
                }
              >
                <Icon className="size-4" />
                <span className="hidden sm:inline">{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-primary to-indigo-400 text-xs font-semibold text-primary-foreground">
                {initials(user)}
              </div>
              <div className="hidden leading-tight sm:block">
                <p className="text-sm font-medium">{user?.firstname} {user?.lastname}</p>
                <p className="text-xs text-muted-foreground">@{user?.username}</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout} title="Sign out">
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container max-w-3xl py-8">
        <Outlet />
      </main>
    </div>
  );
}
