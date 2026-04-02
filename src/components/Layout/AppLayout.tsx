import { Outlet, NavLink, useLocation } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { useAuth } from "@/hooks/useAuth";
import { LayoutDashboard, User, Inbox, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import BBBalanceHeader from "@/components/Chatbots/BBBalanceHeader";
import { cn } from "@/lib/utils";

const userNavItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Perfil", url: "/configuracoes", icon: User },
  { title: "Pedidos Recebidos", url: "/pedidos-recebidos", icon: Inbox },
];

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const isAdmin = user?.tipo === 'admin';

  const isActive = (path: string) => {
    if (path === "/" && location.pathname === "/") return true;
    if (path !== "/" && location.pathname.startsWith(path)) return true;
    return false;
  };

  // Usuário final: navegação horizontal no cabeçalho
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex flex-col w-full bg-background">
        {/* Header com navegação horizontal para usuário final */}
        <header className="h-16 border-b border-border bg-card sticky top-0 z-50 shadow-sm">
          <div className="h-full max-w-7xl mx-auto px-4 flex items-center justify-between">
            {/* Logo - Lado esquerdo */}
            <div className="flex items-center gap-3">
              <img 
                src="/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png" 
                alt="BotLeva"
                className="w-9 h-9 rounded-md"
              />
              <span className="font-bold text-lg text-foreground hidden sm:block">BotLeva</span>
            </div>

            {/* Navegação central */}
            <nav className="flex items-center gap-1 sm:gap-2">
              {userNavItems.map((item) => (
                <NavLink
                  key={item.url}
                  to={item.url}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    isActive(item.url)
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <item.icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{item.title}</span>
                </NavLink>
              ))}
            </nav>

            {/* Lado direito - Saldo BBs + Usuário + Theme + Logout */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Saldo de BBs */}
              <BBBalanceHeader />
              
              <div className="text-right hidden md:block">
                <p className="text-sm font-medium text-foreground truncate max-w-32">{user?.nome}</p>
                <p className="text-xs text-muted-foreground">{user?.empresa || 'Usuário'}</p>
              </div>
              
              {/* Toggle de Tema */}
              <ThemeToggle />
              
              <Button
                variant="ghost"
                size="sm"
                onClick={signOut}
                className="text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline ml-2">Sair</span>
              </Button>
            </div>
          </div>
        </header>

        {/* Conteúdo principal */}
        <main className="flex-1 p-4 sm:p-6 overflow-auto bg-background">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    );
  }

  // Admin: layout com sidebar
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <main className="flex-1 flex flex-col">
          <header className="h-14 border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex items-center px-4">
            <SidebarTrigger className="lg:hidden" />
          </header>
          <div className="flex-1 p-6 overflow-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}