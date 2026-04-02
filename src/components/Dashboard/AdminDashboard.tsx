import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import ChatbotCard from '@/components/Chatbots/ChatbotCard';
import EnhancedChatbotModal from '@/components/Chatbots/EnhancedChatbotModal';
import ChatbotChat from '@/components/Chatbots/ChatbotChat';
import PermissionsModal from '@/components/Chatbots/PermissionsModal';
import EnhancedChatbotLogs from '@/components/Chatbots/EnhancedChatbotLogs';
import CategoryManager from '@/components/Chatbots/CategoryManager';
import N8nIntegrationModal from '@/components/Chatbots/N8nIntegrationModal';
import AdminRechargeCodesModal from '@/components/Admin/AdminRechargeCodesModal';
import AdminPackageModal from '@/components/Admin/AdminPackageModal';
import ChatbotStatsModal from '@/components/Chatbots/ChatbotStatsModal';
import RechargeModal from '@/components/Chatbots/RechargeModal';
import { buildPublicWidgetEmbedCode } from '@/utils/embed';
import { 
  Users, 
  Bot, 
  MessageSquare, 
  Activity, 
  Settings,
  Plus,
  RefreshCw,
  Folder,
  FolderOpen,
  ArrowLeft,
  Coins,
  AlertTriangle,
  Ticket
} from 'lucide-react';

interface DashboardStats {
  totalUsers: number;
  totalChatbots: number;
  totalConversations: number;
  activeToday: number;
}

interface Chatbot {
  id: string;
  nome: string;
  icone_url?: string;
  categoria_id?: string | null;
  categoria?: { nome: string };
  n8n_endpoint_url?: string;
  modos: {
    inicio: boolean;
    conversa: boolean;
    ajuda: boolean;
  };
  iframe_config?: {
    allowedModes: string[];
    defaultMode: string;
    extendEnabled: boolean;
  };
  usuario_id?: string;
  usuario?: { nome: string; email: string };
  system_prompt: string;
  url_base?: string;
  temperatura: number;
  response_format?: any;
  modo_conteudos?: any;
  style_config?: any;
}

interface Categoria {
  id: string;
  nome: string;
}

interface SolicitacaoChatbot {
  id: string;
  nome_chatbot: string;
  descricao_funcional: string;
  area_atuacao: string;
  estilo_visual?: string;
  preferencias_comportamento?: string;
  preferencias_integracao?: string;
  status: 'pendente' | 'aprovado' | 'rejeitado';
  criado_em: string;
  usuario_id: string;
  observacoes_admin?: string;
  usuario: {
    nome: string;
    email: string;
  };
}

export default function AdminDashboard() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 2,
    totalChatbots: 0,
    totalConversations: 0,
    activeToday: 1
  });
  
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoChatbot[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingChatbot, setEditingChatbot] = useState<Chatbot | undefined>();
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [activeChatbot, setActiveChatbot] = useState<Chatbot | undefined>();
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const [permissionsChatbot, setPermissionsChatbot] = useState<Chatbot | undefined>();
  const [logsModalOpen, setLogsModalOpen] = useState(false);
  const [logsChatbot, setLogsChatbot] = useState<Chatbot | undefined>();
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<{ id: string; nome: string } | null>(null);
  const [n8nModalOpen, setN8nModalOpen] = useState(false);
  const [n8nChatbot, setN8nChatbot] = useState<Chatbot | null>(null);
  const [rechargeCodesModalOpen, setRechargeCodesModalOpen] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [statsChatbot, setStatsChatbot] = useState<Chatbot | null>(null);
  const [rechargeModalOpen, setRechargeModalOpen] = useState(false);
  const [rechargeChatbot, setRechargeChatbot] = useState<Chatbot | null>(null);
  const [packageModalOpen, setPackageModalOpen] = useState(false);
  const [packageChatbot, setPackageChatbot] = useState<Chatbot | null>(null);

  useEffect(() => {
    // CRÍTICO: Só buscar dados quando o usuário estiver autenticado
    const initializeAndFetch = async () => {
      if (!user?.id) {
        console.log('[AdminDashboard] Aguardando autenticação do usuário...');
        return;
      }
      
      console.log('[AdminDashboard] Usuário autenticado, configurando RLS e buscando dados:', user.id);
      
      // CRÍTICO: Definir contexto RLS UMA VEZ antes de todas as queries
      try {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
        console.log('[AdminDashboard] Contexto RLS definido com sucesso');
      } catch (rpcError) {
        console.error('[AdminDashboard] ERRO CRÍTICO ao definir contexto RLS:', rpcError);
        // Continuar mesmo com erro para tentar carregar dados
      }
      
      // Agora buscar todos os dados (em paralelo para melhor performance)
      await Promise.all([
        fetchChatbots(),
        fetchCategorias(),
        fetchStats(),
        fetchSolicitacoes()
      ]);
    };
    
    initializeAndFetch();
  }, [user?.id]);

  const fetchStats = async () => {
    try {
      // Definir contexto RLS antes das queries
      if (user?.id) {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      }

      // Buscar total de usuários
      const { count: usuariosCount, error: usersError } = await supabase
        .from('usuarios')
        .select('*', { count: 'exact', head: true });

      if (usersError) {
        console.error('[AdminDashboard] Erro ao buscar usuários:', usersError);
      }

      // Buscar total de chatbots
      const { count: chatbotsCount, error: chatbotsError } = await supabase
        .from('chatbots')
        .select('*', { count: 'exact', head: true });

      if (chatbotsError) {
        console.error('[AdminDashboard] Erro ao buscar chatbots:', chatbotsError);
      }

      // Buscar total de logs (conversas)
      const { count: logsCount, error: logsError } = await supabase
        .from('logs_chatbot')
        .select('*', { count: 'exact', head: true });

      if (logsError) {
        console.error('[AdminDashboard] Erro ao buscar logs:', logsError);
      }

      console.log('[AdminDashboard] Stats carregadas:', { 
        usuarios: usuariosCount, 
        chatbots: chatbotsCount, 
        logs: logsCount 
      });

      setStats({
        totalUsers: usuariosCount || 0,
        totalChatbots: chatbotsCount || 0,
        totalConversations: logsCount || 0,
        activeToday: usuariosCount || 0
      });
    } catch (error) {
      console.error('[AdminDashboard] Error fetching stats:', error);
    }
  };

  const fetchChatbots = async () => {
    try {
      setLoading(true);

      // Definir contexto RLS antes da query
      if (user?.id) {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      }

      const { data, error } = await supabase
        .from('chatbots')
        .select(`
          *,
          categoria:categorias(nome),
          usuario:usuarios(nome, email)
        `)
        .order('criado_em', { ascending: false });

      if (error) {
        console.error('[AdminDashboard] Erro ao buscar chatbots:', error);
        toast({
          title: "Erro",
          description: "Erro ao carregar chatbots: " + error.message,
          variant: "destructive",
        });
        return;
      }

      console.log('[AdminDashboard] Chatbots carregados:', data?.length || 0);
      setChatbots(data as any[]);
      // Também atualizar o contador de stats para garantir consistência
      setStats(prev => ({ ...prev, totalChatbots: (data || []).length }));
    } catch (error) {
      console.error('[AdminDashboard] Error fetching chatbots:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategorias = async () => {
    try {
      // Definir contexto RLS antes da query
      if (user?.id) {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      }
      
      const { data, error } = await supabase
        .from('categorias')
        .select('*')
        .order('nome');

      if (error) {
        console.error('Error fetching categories:', error);
        return;
      }

      setCategorias(data || []);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const fetchSolicitacoes = async () => {
    try {
      // Definir contexto RLS antes da query
      if (user?.id) {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      }

      const { data, error } = await supabase
        .from('solicitacoes_chatbot')
        .select(`
          *,
          usuario:usuarios!solicitacoes_chatbot_usuario_id_fkey(nome, email),
          respondido:usuarios!solicitacoes_chatbot_respondido_por_fkey(nome, email)
        `)
        .order('criado_em', { ascending: false });

      if (error) {
        console.error('Erro ao buscar solicitações:', error);
        return;
      }

      // Mapear dados para garantir type safety
      const solicitacoesFormatted = (data || []).map(item => ({
        id: item.id,
        nome_chatbot: item.nome_chatbot,
        descricao_funcional: item.descricao_funcional,
        area_atuacao: item.area_atuacao,
        estilo_visual: item.estilo_visual,
        preferencias_comportamento: item.preferencias_comportamento,
        preferencias_integracao: item.preferencias_integracao,
        status: (item.status as 'pendente' | 'aprovado' | 'rejeitado') || 'pendente',
        criado_em: item.criado_em,
        usuario_id: item.usuario_id,
        observacoes_admin: item.observacoes_admin,
        usuario: {
          nome: (item.usuario as any)?.nome || 'N/A',
          email: (item.usuario as any)?.email || 'N/A'
        }
      }));

      setSolicitacoes(solicitacoesFormatted);
    } catch (error) {
      console.error('Erro ao buscar solicitações:', error);
    }
  };

  const handleAprovarSolicitacao = async (id: string) => {
    try {
      const { error } = await supabase
        .from('solicitacoes_chatbot')
        .update({ 
          status: 'aprovado',
          respondido_por: user?.id,
          atualizado_em: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Solicitação aprovada",
        description: "A solicitação foi aprovada com sucesso.",
      });

      fetchSolicitacoes();
    } catch (error: any) {
      console.error('Erro ao aprovar solicitação:', error);
      toast({
        title: "Erro",
        description: "Erro ao aprovar solicitação: " + error.message,
        variant: "destructive",
      });
    }
  };

  const handleRejeitarSolicitacao = async (id: string, observacoes?: string) => {
    try {
      const { error } = await supabase
        .from('solicitacoes_chatbot')
        .update({ 
          status: 'rejeitado',
          respondido_por: user?.id,
          observacoes_admin: observacoes,
          atualizado_em: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Solicitação rejeitada",
        description: "A solicitação foi rejeitada.",
      });

      fetchSolicitacoes();
    } catch (error: any) {
      console.error('Erro ao rejeitar solicitação:', error);
      toast({
        title: "Erro",
        description: "Erro ao rejeitar solicitação: " + error.message,
        variant: "destructive",
      });
    }
  };

  const handleCreateChatbot = () => {
    setEditingChatbot(undefined);
    setModalOpen(true);
  };

  const handleEditChatbot = (chatbot: Chatbot) => {
    setEditingChatbot(chatbot);
    setModalOpen(true);
  };

  const handleChatWithBot = (chatbot: Chatbot) => {
    setActiveChatbot(chatbot);
    setChatModalOpen(true);
  };

  const handlePermissions = (chatbot: Chatbot) => {
    setPermissionsChatbot(chatbot);
    setPermissionsModalOpen(true);
  };

  const handleLogs = (chatbot: Chatbot) => {
    setLogsChatbot(chatbot);
    setLogsModalOpen(true);
  };

  const handleIntegrationSettings = (chatbot: Chatbot) => {
    setN8nChatbot(chatbot);
    setN8nModalOpen(true);
  };

  const handleStats = (chatbot: Chatbot) => {
    setStatsChatbot(chatbot);
    setStatsModalOpen(true);
  };

  const handleRecharge = (chatbot: Chatbot) => {
    setRechargeChatbot(chatbot);
    setRechargeModalOpen(true);
  };

  const handlePackage = (chatbot: Chatbot) => {
    setPackageChatbot(chatbot);
    setPackageModalOpen(true);
  };
  const handleMoveToCategory = async (chatbot: Chatbot, newCategoryId: string | null) => {
    try {
      const { error } = await supabase
        .from('chatbots')
        .update({ categoria_id: newCategoryId })
        .eq('id', chatbot.id);

      if (error) throw error;

      toast({
        title: "Categoria atualizada",
        description: "O chatbot foi movido para a nova categoria",
      });

      fetchChatbots();
    } catch (error: any) {
      console.error('Error updating category:', error);
      toast({
        title: "Erro",
        description: "Erro ao atualizar categoria",
        variant: "destructive",
      });
    }
  };

  const handleCopyIframe = async (chatbot: Chatbot) => {
    const iframeConfig = chatbot.iframe_config || {
      allowedModes: ['conversa'],
      defaultMode: 'conversa',
      extendEnabled: false
    };

    const iframeCode = buildPublicWidgetEmbedCode(chatbot.id);

    try {
      await navigator.clipboard.writeText(iframeCode);
      toast({
        title: "Copiado!",
        description: "Código do iframe copiado para a área de transferência",
      });
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível copiar o código",
        variant: "destructive",
      });
    }
  };

  const handleModalClose = () => {
    setModalOpen(false);
    setEditingChatbot(undefined);
  };

  const handleModalSave = () => {
    fetchChatbots();
    fetchStats();
  };

  const handleCreateBotLevaDocs = async () => {
    const chatbotData = {
      nome: 'BotLeva Docs',
      system_prompt: 'Você é o assistente oficial de documentação da BotLeva. Responda de forma clara e objetiva, em português, usando apenas o conteúdo da base de conhecimento anexada a este chatbot. Quando relevante, formate o texto em pequenos parágrafos. Não invente fatos. Se faltar informação, diga exatamente o que falta.',
      url_base: 'https://docs.botleva.com',
      usuario_id: '0ef7939e-c6b9-4f2a-ad3a-9e14be9ad995', // Usuário Teste
      categoria_id: '3d3e4c3e-dd24-4cf3-a894-c449a73a257e', // Documentação
      temperatura: 0.7,
      modos: { inicio: true, conversa: true, ajuda: true },
      iframe_config: { allowedModes: ['conversa'], defaultMode: 'conversa', extendEnabled: true },
      response_format: { markdown: true, links: true },
      modo_conteudos: { inicio: 'Bem-vindo à documentação da BotLeva!', ajuda: 'Consulte nossa documentação completa.' },
      style_config: {
        position: 'bottom-right',
        offset: { x: 20, y: 20 },
        iconStyle: 'circular',
        iconAnimation: 'pulse',
        openAnimation: 'fade',
        borderRadius: 50,
        borderColor: '#3CB351',
        shadowType: 'soft',
        theme: 'auto',
        backgroundTransparent: false,
        colors: {
          primary: '#3CB351',
          secondary: '#F4B400',
          accent: '#1A1A1A',
          background: '#FFFFFF',
          text: '#000000'
        }
      }
    };

    try {
      const { data, error } = await supabase
        .from('chatbots')
        .insert([chatbotData])
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "BotLeva Docs criado",
        description: "Chatbot de documentação criado com sucesso!",
      });

      // Atualizar lista
      await fetchChatbots();
      await fetchStats();
    } catch (error: any) {
      console.error('Error creating test chatbot:', error);
      toast({
        title: "Erro",
        description: "Erro ao criar chatbot de teste: " + error.message,
        variant: "destructive",
      });
    }
  };

  const handleCreateBotLevaSuporte = async () => {
    const chatbotData = {
      nome: 'BotLeva Suporte',
      system_prompt: 'Você é o assistente de suporte da BotLeva. Ajude o usuário a: entrar, acessar seus chatbots, copiar o embed, entender os logs e solicitar alterações de perfil. Seja direto, educado e resolutivo. Nunca invente dados; baseie-se no conteúdo associado a este chatbot.',
      url_base: 'https://suporte.botleva.com',
      usuario_id: '0ef7939e-c6b9-4f2a-ad3a-9e14be9ad995', // Usuário Teste
      categoria_id: '10ca9326-ec36-45a0-8de4-1ce088a0ecb2', // Suporte
      temperatura: 0.8,
      modos: { inicio: true, conversa: true, ajuda: true },
      iframe_config: { allowedModes: ['conversa', 'ajuda'], defaultMode: 'conversa', extendEnabled: true },
      response_format: { markdown: true, links: true },
      modo_conteudos: { inicio: 'Como posso ajudar você hoje?', ajuda: 'Consulte nossa base de conhecimento ou fale conosco.' },
      style_config: {
        position: 'bottom-right',
        offset: { x: 20, y: 20 },
        iconStyle: 'circular',
        iconAnimation: 'pulse',
        openAnimation: 'fade',
        borderRadius: 50,
        borderColor: '#F4B400',
        shadowType: 'soft',
        theme: 'auto',
        backgroundTransparent: false,
        colors: {
          primary: '#F4B400',
          secondary: '#3CB351',
          accent: '#1A1A1A',
          background: '#FFFFFF',
          text: '#000000'
        }
      }
    };

    try {
      const { data, error } = await supabase
        .from('chatbots')
        .insert([chatbotData])
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "BotLeva Suporte criado",
        description: "Chatbot de suporte criado com sucesso!",
      });

      // Atualizar lista
      await fetchChatbots();
      await fetchStats();
    } catch (error: any) {
      console.error('Error creating test chatbot:', error);
      toast({
        title: "Erro",
        description: "Erro ao criar chatbot de teste: " + error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border mb-8">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img 
              src="/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png" 
              alt="BotLeva"
              className="w-10 h-10"
            />
            <div>
              <h1 className="text-xl font-bold text-primary">BotLeva</h1>
              <p className="text-sm text-muted-foreground">Painel Administrativo</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium text-foreground">{user?.nome}</p>
              <Badge variant="secondary" className="bg-primary text-primary-foreground">
                {user?.tipo === 'admin' ? 'Administrador' : 'Usuário'}  
              </Badge>
            </div>
            <Button
              onClick={signOut}
              variant="outline"
            >
              Sair
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6">
        {/* Cards de Estatísticas */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total de Usuários
              </CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{stats.totalUsers}</div>
              <p className="text-xs text-muted-foreground">
                Usuários registrados
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Chatbots Ativos
              </CardTitle>
              <Bot className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{stats.totalChatbots}</div>
              <p className="text-xs text-muted-foreground">
                Chatbots criados
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Conversas Totais
              </CardTitle>
              <MessageSquare className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{stats.totalConversations}</div>
              <p className="text-xs text-muted-foreground">
                Conversas realizadas
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Ativos Hoje
              </CardTitle>
              <Activity className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{stats.activeToday}</div>
              <p className="text-xs text-muted-foreground">
                Usuários ativos hoje
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Seções Principais */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Ações Rápidas */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-foreground">Ações Rápidas</CardTitle>
                <CardDescription className="text-muted-foreground">
                  Gerenciar usuários, chatbots e configurações
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  <Button 
                    onClick={handleCreateChatbot}
                    className="h-20 flex-col gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    <Bot className="h-6 w-6" />
                    Criar Chatbot
                  </Button>
                  <Button 
                    onClick={() => setCategoryManagerOpen(true)}
                    variant="secondary"
                    className="h-20 flex-col gap-2"
                  >
                    <Folder className="h-6 w-6" />
                    Gerenciar Categorias
                  </Button>
                  <Button 
                    onClick={() => setRechargeCodesModalOpen(true)}
                    variant="secondary"
                    className="h-20 flex-col gap-2"
                  >
                    <Ticket className="h-6 w-6" />
                    Códigos de Recarga
                  </Button>
                </div>
                
                {/* Testes rápidos */}
                <div className="mt-4 grid grid-cols-1 gap-2">
                  <Button 
                    onClick={handleCreateBotLevaDocs}
                    size="sm"
                    variant="outline"
                    className="justify-start"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Criar BotLeva Docs (Teste)
                  </Button>
                  <Button 
                    onClick={handleCreateBotLevaSuporte}
                    size="sm"
                    variant="outline"
                    className="justify-start"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Criar BotLeva Suporte (Teste)
                  </Button>
                </div>
              </CardContent>
            </Card>


            {/* Lista de Chatbots por Categorias */}
            {selectedCategory ? (
              <Card className="glass-card border-border/50">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedCategory(null)}
                        className="mb-2 -ml-2"
                      >
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Voltar às categorias
                      </Button>
                      <CardTitle className="text-light-text">{selectedCategory.nome}</CardTitle>
                      <CardDescription className="text-medium-text">
                        Chatbots nesta categoria
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {chatbots
                      .filter(c => c.categoria_id === selectedCategory.id)
                      .map(chatbot => (
                        <ChatbotCard
                          key={chatbot.id}
                          chatbot={chatbot}
                          categorias={categorias}
                          onEdit={handleEditChatbot}
                          onChat={handleChatWithBot}
                          onPermissions={handlePermissions}
                          onLogs={handleLogs}
                          onCopyIframe={handleCopyIframe}
                          onIntegrationSettings={handleIntegrationSettings}
                          onMoveToCategory={handleMoveToCategory}
                          onStats={handleStats}
                          onRecharge={handleRecharge}
                          onPackage={handlePackage}
                          isAdmin={true}
                        />
                      ))}
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="glass-card border-border/50">
                <CardHeader>
                  <CardTitle className="text-light-text">Categorias de Chatbots</CardTitle>
                  <CardDescription className="text-medium-text">
                    Selecione uma categoria para ver os chatbots
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {categorias.map(categoria => {
                      const chatbotsCount = chatbots.filter(c => c.categoria_id === categoria.id).length;
                      return (
                        <button
                          key={categoria.id}
                          onClick={() => setSelectedCategory(categoria)}
                          className="p-6 border border-border/30 rounded-lg hover:border-green-primary/50 hover:bg-dark-surface/50 transition-all text-left group"
                        >
                          <div className="flex items-start justify-between mb-3">
                            <FolderOpen className="h-8 w-8 text-yellow-accent group-hover:text-green-primary transition-colors" />
                            <span className="text-sm text-medium-text">{chatbotsCount} chatbot{chatbotsCount !== 1 ? 's' : ''}</span>
                          </div>
                          <h3 className="font-medium text-light-text">{categoria.nome}</h3>
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setSelectedCategory({ id: 'sem-categoria', nome: 'Sem Categoria' })}
                      className="p-6 border border-border/30 rounded-lg hover:border-green-primary/50 hover:bg-dark-surface/50 transition-all text-left group"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <Folder className="h-8 w-8 text-medium-text group-hover:text-green-primary transition-colors" />
                        <span className="text-sm text-medium-text">
                          {chatbots.filter(c => !c.categoria_id).length} chatbot{chatbots.filter(c => !c.categoria_id).length !== 1 ? 's' : ''}
                        </span>
                      </div>
                      <h3 className="font-medium text-light-text">Sem Categoria</h3>
                    </button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Pedidos Recebidos */}
          {solicitacoes.length > 0 && (
            <Card className="glass-card border-border/50">
              <CardHeader>
                <CardTitle className="text-light-text">Pedidos Recebidos ({solicitacoes.filter(s => s.status === 'pendente').length} pendentes)</CardTitle>
                <CardDescription className="text-medium-text">
                  Solicitações de chatbots dos usuários
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {solicitacoes.map((solicitacao) => (
                    <div key={solicitacao.id} className="border border-border/30 rounded-lg p-4">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-medium text-light-text">{solicitacao.nome_chatbot}</h4>
                            {solicitacao.status === 'pendente' && (
                              <Badge variant="outline" className="border-yellow-accent text-yellow-accent text-xs">
                                Pendente
                              </Badge>
                            )}
                            {solicitacao.status === 'aprovado' && (
                              <Badge variant="outline" className="border-green-primary text-green-primary text-xs">
                                Aprovado
                              </Badge>
                            )}
                            {solicitacao.status === 'rejeitado' && (
                              <Badge variant="outline" className="border-red-500 text-red-500 text-xs">
                                Rejeitado
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-medium-text mb-1">
                            <strong>Solicitante:</strong> {solicitacao.usuario.nome} ({solicitacao.usuario.email})
                          </p>
                          <p className="text-sm text-medium-text mb-1">
                            <strong>Área:</strong> {solicitacao.area_atuacao}
                          </p>
                          <p className="text-sm text-medium-text mb-2">
                            <strong>Data:</strong> {new Date(solicitacao.criado_em).toLocaleDateString()}
                          </p>
                          <div className="bg-dark-surface p-3 rounded text-sm text-light-text">
                            <strong>Descrição:</strong><br />
                            {solicitacao.descricao_funcional}
                          </div>
                          {solicitacao.estilo_visual && (
                            <p className="text-sm text-medium-text mt-2">
                              <strong>Estilo Visual:</strong> {solicitacao.estilo_visual}
                            </p>
                          )}
                          {solicitacao.preferencias_comportamento && (
                            <p className="text-sm text-medium-text mt-2">
                              <strong>Comportamento:</strong> {solicitacao.preferencias_comportamento}
                            </p>
                          )}
                          {solicitacao.preferencias_integracao && (
                            <p className="text-sm text-medium-text mt-2">
                              <strong>Integração:</strong> {solicitacao.preferencias_integracao}
                            </p>
                          )}
                          {solicitacao.observacoes_admin && (
                            <div className="bg-yellow-accent/10 p-3 rounded text-sm text-yellow-accent mt-2">
                              <strong>Observações Admin:</strong><br />
                              {solicitacao.observacoes_admin}
                            </div>
                          )}
                        </div>
                      </div>
                      
                      {solicitacao.status === 'pendente' && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleAprovarSolicitacao(solicitacao.id)}
                            className="bg-green-primary hover:bg-green-primary/80 text-white"
                          >
                            Aprovar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const observacoes = prompt("Observações para rejeição (opcional):");
                              handleRejeitarSolicitacao(solicitacao.id, observacoes || undefined);
                            }}
                            className="border-red-500 text-red-500 hover:bg-red-500/10"
                          >
                            Rejeitar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => window.open(`mailto:${solicitacao.usuario.email}?subject=Sobre sua solicitação de chatbot: ${solicitacao.nome_chatbot}`)}
                          >
                            Entrar em Contato
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Status do Sistema */}
        <Card className="glass-card border-border/50">
          <CardHeader>
            <CardTitle className="text-light-text">Status do Sistema</CardTitle>
            <CardDescription className="text-medium-text">
              Informações importantes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-sm">
                <div className="w-2 h-2 bg-green-primary rounded-full"></div>
                <div className="flex-1">
                  <p className="text-light-text">Sistema funcionando</p>
                  <p className="text-medium-text text-xs">Todos os serviços ativos</p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <div className="w-2 h-2 bg-yellow-accent rounded-full"></div>
                <div className="flex-1">
                  <p className="text-light-text">Usuários criados</p>
                  <p className="text-medium-text text-xs">2 usuários seed configurados</p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <div className="flex-1">
                  <p className="text-light-text">Chatbots: {chatbots.length}</p>
                  <p className="text-medium-text text-xs">Criados e ativos</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modais */}
      <EnhancedChatbotModal
        isOpen={modalOpen}
        onClose={handleModalClose}
        chatbot={editingChatbot}
        categorias={categorias}
        onSave={handleModalSave}
      />

      <ChatbotChat
        isOpen={chatModalOpen}
        onClose={() => setChatModalOpen(false)}
        chatbot={activeChatbot}
      />

      <PermissionsModal
        isOpen={permissionsModalOpen}
        onClose={() => setPermissionsModalOpen(false)}
        chatbot={permissionsChatbot}
      />

      <EnhancedChatbotLogs
        isOpen={logsModalOpen}
        onClose={() => setLogsModalOpen(false)}
        chatbot={logsChatbot}
      />

      <CategoryManager
        isOpen={categoryManagerOpen}
        onClose={() => setCategoryManagerOpen(false)}
        categorias={categorias}
        onRefresh={fetchCategorias}
      />

      <N8nIntegrationModal
        isOpen={n8nModalOpen}
        onClose={() => setN8nModalOpen(false)}
        chatbot={n8nChatbot}
        onSaved={fetchChatbots}
      />

      <AdminRechargeCodesModal
        isOpen={rechargeCodesModalOpen}
        onClose={() => setRechargeCodesModalOpen(false)}
      />

      <ChatbotStatsModal
        isOpen={statsModalOpen}
        onClose={() => setStatsModalOpen(false)}
        chatbot={statsChatbot}
      />

      <RechargeModal
        isOpen={rechargeModalOpen}
        onClose={() => setRechargeModalOpen(false)}
        chatbot={rechargeChatbot}
        onSuccess={fetchChatbots}
      />

      <AdminPackageModal
        isOpen={packageModalOpen}
        onClose={() => setPackageModalOpen(false)}
        chatbot={packageChatbot}
        onSaved={fetchChatbots}
      />
    </div>
  );
}
