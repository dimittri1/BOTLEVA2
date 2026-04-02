import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import {
  Bot,
  LayoutDashboard,
  Users,
  Bell,
  Settings,
  LogOut,
  Inbox,
  Package,
  Ticket,
  BarChart3
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/ThemeToggle";

const navigationItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard, roles: ["admin", "usuario"] },
  { title: "Gestão de Chatbots", url: "/chatbots", icon: Bot, roles: ["admin", "usuario"] },
  { title: "Gestão de Pacotes", url: "/gestao-pacotes", icon: Package, roles: ["admin"] },
  { title: "Códigos de Recarga", url: "/codigos-recarga", icon: Ticket, roles: ["admin"] },
  { title: "Usuários", url: "/usuarios", icon: Users, roles: ["admin"] },
  { title: "Pedidos Recebidos", url: "/pedidos-recebidos", icon: Inbox, roles: ["admin", "usuario"] },
  { title: "Estatísticas", url: "/estatisticas", icon: BarChart3, roles: ["admin"] },
  { title: "Notificações", url: "/notificacoes", icon: Bell, roles: ["admin", "usuario"] },
  { title: "Configurações", url: "/configuracoes", icon: Settings, roles: ["admin", "usuario"] }
];

export function AppSidebar() {
  const { user, signOut } = useAuth();
  const { open } = useSidebar();
  const location = useLocation();
  const currentPath = location.pathname;

  const collapsed = !open;

  const filteredItems = navigationItems.filter(item => 
    item.roles.includes(user?.tipo || 'usuario')
  );

  const isActive = (path: string) => {
    if (path === "/" && currentPath === "/") return true;
    if (path !== "/" && currentPath.startsWith(path)) return true;
    return false;
  };

  const getNavCls = (path: string) => 
    isActive(path) 
      ? "bg-primary text-primary-foreground shadow-md" 
      : "hover:bg-accent hover:text-accent-foreground";

  const getUserInitials = () => {
    if (!user?.nome) return "U";
    return user.nome.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  };

  return (
    <Sidebar className="border-r border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <SidebarHeader className="border-b border-border/40 p-4">
        <div className="flex items-center gap-3">
          <img 
            src="/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png" 
            alt="BotLeva"
            className="w-8 h-8 rounded-md"
          />
          {!collapsed && (
            <div className="flex flex-col">
              <span className="font-bold text-sm">BotLeva</span>
              <span className="text-xs text-muted-foreground">
                {user?.tipo === 'admin' ? 'Administrador' : 'Usuário'}
              </span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="p-2">
        <SidebarGroup>
          <SidebarGroupLabel className={collapsed ? "sr-only" : ""}>
            Navegação
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink 
                      to={item.url} 
                      className={`${getNavCls(item.url)} transition-colors duration-200`}
                    >
                      <item.icon className="w-4 h-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-border/40 p-4 space-y-3">
        <div className="flex items-center gap-3">
          <Avatar className="w-8 h-8">
            <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">
              {getUserInitials()}
            </AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.nome}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={signOut}
            className="p-2 hover:bg-destructive hover:text-destructive-foreground"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
        
        <div className="flex items-center justify-between">
          {!collapsed && <span className="text-sm text-muted-foreground">Tema:</span>}
          <ThemeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}