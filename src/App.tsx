import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import AppLayout from "./components/Layout/AppLayout";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Chatbots from "./pages/Chatbots";
import Usuarios from "./pages/Usuarios";
import Configuracoes from "./pages/Configuracoes";
import Notificacoes from "./pages/Notificacoes";
import PedidosRecebidos from "./pages/PedidosRecebidos";
import GestaoPacotes from "./pages/GestaoPacotes";
import Estatisticas from "./pages/Estatisticas";
import CodigosRecarga from "./pages/CodigosRecarga";
import ChatbotEmbed from "@/pages/ChatbotEmbed";
import ChatbotInline from "./pages/ChatbotInline";
import ChatbotEmbedOnly from "@/pages/ChatbotEmbedOnly";
import ChatbotTest from "./pages/ChatbotTest";
import NotFound from "./pages/NotFound";
import BotlevaServicos from "./pages/BotlevaServicos";

function App() {
  return (
    <BrowserRouter>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <Routes>
          {/* Rotas públicas */}
          <Route path="/embed/:id" element={<ChatbotEmbedOnly />} />
          <Route path="/inline/:id" element={<ChatbotInline />} />
          <Route path="/botlevaservicos" element={<BotlevaServicos />} />
          
          {/* Rotas protegidas */}
          <Route path="/*" element={
            <AuthProvider>
              <Routes>
                <Route path="/auth" element={<Auth />} />
                <Route path="/test/:id" element={<ChatbotEmbed />} />
                <Route path="/" element={<AppLayout />}>
                  <Route index element={<Index />} />
                  <Route path="chatbots" element={<Chatbots />} />
                  <Route path="usuarios" element={<Usuarios />} />
                  <Route path="pedidos-recebidos" element={<PedidosRecebidos />} />
                  <Route path="configuracoes" element={<Configuracoes />} />
                  <Route path="notificacoes" element={<Notificacoes />} />
                  <Route path="gestao-pacotes" element={<GestaoPacotes />} />
                  <Route path="estatisticas" element={<Estatisticas />} />
                  <Route path="codigos-recarga" element={<CodigosRecarga />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </AuthProvider>
          } />
        </Routes>
      </TooltipProvider>
    </BrowserRouter>
  );
}

export default App;