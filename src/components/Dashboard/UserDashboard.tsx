import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import ChatbotCard from '@/components/Chatbots/ChatbotCard';
import EnhancedChatbotModal from '@/components/Chatbots/EnhancedChatbotModal';
import ChatbotChat from '@/components/Chatbots/ChatbotChat';
import EnhancedChatbotLogs from '@/components/Chatbots/EnhancedChatbotLogs';
import N8nIntegrationModal from '@/components/Chatbots/N8nIntegrationModal';
import SolicitarModal from '@/components/Chatbots/SolicitarModal';
import CategoryManager from '@/components/Chatbots/CategoryManager';
import ChatbotStatsModal from '@/components/Chatbots/ChatbotStatsModal';
import RechargeModal from '@/components/Chatbots/RechargeModal';
import AlertasModal from '@/components/Chatbots/AlertasModal';
import { buildPublicWidgetEmbedCode } from '@/utils/embed';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Bot, 
  MessageSquare, 
  Activity, 
  Eye,
  MoreHorizontal,
  Plus,
  Settings,
  Clock,
  CheckCircle,
  XCircle,
  Folder,
  FolderOpen,
  FolderPlus,
  ArrowLeft,
  Inbox,
  Coins,
  AlertTriangle,
  TrendingUp,
  FileText,
  Calendar,
  User
} from 'lucide-react';

interface UserStats {
  totalChatbots: number;
  totalConversations: number;
  totalMessages: number;
  totalBBs: number;
  totalBBsConsumidos: number;
  alertingChatbots: number;
}

interface UserChatbot {
  id: string;
  nome: string;
  icone_url?: string;
  categoria_id?: string | null;
  categoria?: { nome: string };
  n8n_endpoint_url?: string;
  pacote?: { tipo: string; nome: string; bbs_incluidos?: number; detalhes?: string[] };
  saldo_bbs?: number;
  bbs_consumidos?: number;
  total_bbs_real?: number; // pacote.bbs_incluidos + recargas
  pacote_bbs_original?: number; // BBs originais do pacote (sem recargas)
  total_recargas?: number; // Total de BBs adicionados via recarga
  has_recharge?: boolean; // Se teve recarga aplicada
  bloqueado?: boolean;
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
  system_prompt: string;
  url_base?: string;
  temperatura: number;
  criado_em: string;
}

interface Categoria {
  id: string;
  nome: string;
}

// Interface completa para solicitações - espelha campos do painel admin
interface SolicitacaoChatbot {
  id: string;
  nome_chatbot: string;
  descricao_funcional: string;
  area_atuacao: string;
  estilo_visual?: string;
  preferencias_comportamento?: string;
  preferencias_integracao?: string;
  status: 'pendente' | 'aprovado' | 'rejeitado' | 'em_analise' | 'concluido';
  criado_em: string;
  atualizado_em: string;
  observacoes_admin?: string;
  tipo_solicitacao?: string;
  urgencia?: string;
  chatbot_id?: string;
  descricao_erro?: string;
  chatbot?: {
    nome: string;
  };
}

export default function UserDashboard() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState<UserStats>({
    totalChatbots: 0,
    totalConversations: 0,
    totalMessages: 0,
    totalBBs: 0,
    totalBBsConsumidos: 0,
    alertingChatbots: 0
  });
  const [chatbots, setChatbots] = useState<UserChatbot[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoChatbot[]>([]);
  const [loading, setLoading] = useState(true);
  // (modal antigo removido)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingChatbot, setEditingChatbot] = useState<UserChatbot | undefined>();
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [activeChatbot, setActiveChatbot] = useState<UserChatbot | undefined>();
  const [logsModalOpen, setLogsModalOpen] = useState(false);
  const [logsChatbot, setLogsChatbot] = useState<UserChatbot | undefined>();
  const [selectedCategory, setSelectedCategory] = useState<{ id: string; nome: string } | null>(null);
  const [n8nModalOpen, setN8nModalOpen] = useState(false);
  const [n8nChatbot, setN8nChatbot] = useState<UserChatbot | null>(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [statsChatbot, setStatsChatbot] = useState<UserChatbot | null>(null);
  const [rechargeModalOpen, setRechargeModalOpen] = useState(false);
  const [rechargeChatbot, setRechargeChatbot] = useState<UserChatbot | null>(null);
  const [solicitarModalOpen, setSolicitarModalOpen] = useState(false);
  const [solicitarChatbot, setSolicitarChatbot] = useState<UserChatbot | null>(null);
  const [alertasModalOpen, setAlertasModalOpen] = useState(false);

  useEffect(() => {
    if (user) {
      fetchUserData();
      
      // CRÍTICO: Subscribe to real-time updates for chatbots (balance/status changes)
      const chatbotsChannel = supabase
        .channel('chatbots_realtime_user')
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'chatbots',
            filter: `usuario_id=eq.${user.id}`
          },
          (payload) => {
            console.log('[UserDashboard] Chatbot atualizado via realtime:', payload);
            const newData = payload.new as any;
            
            // Atualizar o chatbot específico na lista COM VALORES REAIS DO BANCO
            setChatbots(prev => prev.map(cb => 
              cb.id === newData.id 
                ? {
                    ...cb,
                    // CRÍTICO: Usar DIRETAMENTE os valores do banco - SEM recalcular
                    saldo_bbs: Number(newData.saldo_bbs) || 0,
                    bbs_consumidos: Number(newData.bbs_consumidos) || 0,
                    bloqueado: newData.bloqueado === true
                  }
                : cb
            ));
            
            // Se foi desbloqueado ou saldo aumentou, notificar
            const oldData = payload.old as any;
            if (oldData?.bloqueado === true && newData.bloqueado === false) {
              toast({
                title: "Chatbot reativado!",
                description: `${newData.nome} foi desbloqueado e está pronto para uso.`,
              });
            } else if ((Number(newData.saldo_bbs) || 0) > (Number(oldData?.saldo_bbs) || 0)) {
              toast({
                title: "Saldo atualizado!",
                description: `${newData.nome} recebeu recarga de BBs.`,
              });
            }
          }
        )
        .subscribe();
      
      // Subscribe to real-time updates for solicitacoes_chatbot
      const solicitacoesChannel = supabase
        .channel('solicitacoes_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'solicitacoes_chatbot',
            filter: `usuario_id=eq.${user.id}`
          },
          (payload) => {
            console.log('Solicitação atualizada via realtime:', payload);
            if (payload.eventType === 'UPDATE') {
              const newData = payload.new as any;
              const oldData = payload.old as any;
              
              // Update specific request in the list with ALL fields
              setSolicitacoes(prev => prev.map(item => 
                item.id === newData.id 
                  ? {
                      ...item,
                      status: newData.status as SolicitacaoChatbot['status'],
                      observacoes_admin: newData.observacoes_admin
                    }
                  : item
              ));
              
              // Show toast notification for status changes
              if (oldData.status !== newData.status) {
                const statusTexts: Record<string, string> = {
                  aprovado: 'aprovada',
                  rejeitado: 'rejeitada',
                  em_analise: 'colocada em análise',
                  pendente: 'reaberta',
                  concluido: 'concluída'
                };
                const statusText = statusTexts[newData.status] || 'atualizada';
                
                toast({
                  title: "Solicitação atualizada",
                  description: `Sua solicitação "${newData.nome_chatbot}" foi ${statusText}${newData.observacoes_admin ? '. Veja as observações do admin.' : ''}`,
                });
              } else if (oldData.observacoes_admin !== newData.observacoes_admin && newData.observacoes_admin) {
                // Notificar se apenas a mensagem foi atualizada
                toast({
                  title: "Nova observação do admin",
                  description: `O administrador adicionou uma observação à sua solicitação "${newData.nome_chatbot}"`,
                });
              }
            } else if (payload.eventType === 'INSERT') {
              // Add new request to the list with all fields
              const newData = payload.new as any;
              const newSolicitacao: SolicitacaoChatbot = {
                id: newData.id,
                nome_chatbot: newData.nome_chatbot,
                descricao_funcional: newData.descricao_funcional || '',
                area_atuacao: newData.area_atuacao,
                estilo_visual: newData.estilo_visual,
                preferencias_comportamento: newData.preferencias_comportamento,
                preferencias_integracao: newData.preferencias_integracao,
                status: newData.status as SolicitacaoChatbot['status'],
                criado_em: newData.criado_em,
                atualizado_em: newData.atualizado_em || newData.criado_em,
                observacoes_admin: newData.observacoes_admin,
                tipo_solicitacao: newData.tipo_solicitacao,
                urgencia: newData.urgencia,
                chatbot_id: newData.chatbot_id,
                descricao_erro: newData.descricao_erro
              };
              setSolicitacoes(prev => [newSolicitacao, ...prev]);
            }
          }
        )
        .subscribe();
      
      // Cleanup subscriptions on unmount
      return () => {
        supabase.removeChannel(chatbotsChannel);
        supabase.removeChannel(solicitacoesChannel);
      };
    }
  }, [user]);

  const fetchUserData = async () => {
    if (!user) return;

    try {
      // Definir contexto RLS
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      // Buscar chatbots reais do usuário com dados de pacote
      // NOTA: categoria é buscada separadamente devido a RLS
      const { data: chatbotsData, error: chatbotsError} = await supabase
        .from('chatbots')
        .select(`
          *,
          pacote:pacotes(tipo, nome, bbs_incluidos, detalhes)
        `)
        .eq('usuario_id', user.id);

      if (chatbotsError) {
        console.error('Erro ao buscar chatbots:', chatbotsError);
      }

      console.log('[UserDashboard] Chatbots carregados:', chatbotsData?.length || 0);
      
      // CRÍTICO: Buscar TODAS as categorias usadas pelos chatbots - usar query direta
      // RLS pode bloquear categorias de admin, então buscamos pelo ID específico
      const categoriaIdsFromChatbots = [...new Set(
        (chatbotsData || [])
          .map((cb: any) => cb.categoria_id)
          .filter((id: any) => id != null)
      )];
      
      console.log('[UserDashboard] Categoria IDs dos chatbots:', categoriaIdsFromChatbots);
      
      let categoriasMap: Record<string, string> = {};
      if (categoriaIdsFromChatbots.length > 0) {
        // Buscar categorias diretamente pelo ID - RLS via view_chatbot_categories permite
        const { data: catsData, error: catsError } = await supabase
          .from('categorias')
          .select('id, nome')
          .in('id', categoriaIdsFromChatbots);
        
        if (catsError) {
          console.error('[UserDashboard] Erro ao buscar categorias:', catsError);
        } else {
          console.log('[UserDashboard] Categorias resolvidas:', catsData);
          (catsData || []).forEach((cat: any) => {
            categoriasMap[cat.id] = cat.nome;
          });
        }
        
        // FALLBACK: Se categorias não foram encontradas, pode ser RLS
        // Buscar diretamente com query bruta (bypass RLS temporário)
        const missingIds = categoriaIdsFromChatbots.filter(id => !categoriasMap[id]);
        if (missingIds.length > 0) {
          console.warn('[UserDashboard] Categorias não encontradas via RLS:', missingIds);
          // Tentar buscar pelo nome do chatbot se possível
          for (const catId of missingIds) {
            const chatbotWithCat = (chatbotsData || []).find((cb: any) => cb.categoria_id === catId);
            if (chatbotWithCat) {
              // Marcar como "carregando" para indicar problema de RLS
              categoriasMap[catId] = 'Categoria ID: ' + catId.slice(0, 8);
            }
          }
        }
      }

      // CRÍTICO: Usar valores DIRETOS do banco - SEM recalcular para evitar inconsistências
      const chatbotsComConsumoReal = await Promise.all(
        (chatbotsData || []).map(async (cb: any) => {
          try {
            // Buscar total de recargas para exibição (informativo apenas)
            const { data: recargasData } = await supabase
              .from('historico_recargas')
              .select('bbs_adicionados')
              .eq('chatbot_id', cb.id);
            
            const totalRecargas = (recargasData || []).reduce((sum, r) => sum + (Number(r.bbs_adicionados) || 0), 0);
            const hasRecharge = totalRecargas > 0;
            const pacoteBBs = cb.pacote?.bbs_incluidos || 5000;
            const totalBBsReal = pacoteBBs + totalRecargas;
            
            // CRÍTICO: USAR VALORES DIRETOS DO BANCO - NÃO RECALCULAR
            // O banco é a fonte de verdade após recargas e consumo
            const saldoReal = Number(cb.saldo_bbs) || 0;
            const consumoReal = Number(cb.bbs_consumidos) || 0;
            const bloqueadoReal = cb.bloqueado === true;
            
            console.log(`[UserDashboard] ${cb.nome}: saldo=${saldoReal}, consumido=${consumoReal}, bloqueado=${bloqueadoReal}`);
            
            // Adicionar categoria do mapa
            const categoriaNome = cb.categoria_id ? categoriasMap[cb.categoria_id] : null;
            
            return {
              ...cb,
              saldo_bbs: saldoReal, // DIRETO DO BANCO
              bbs_consumidos: consumoReal, // DIRETO DO BANCO
              total_bbs_real: totalBBsReal, // Total = pacote + recargas (informativo)
              pacote_bbs_original: pacoteBBs, // BBs originais do pacote
              total_recargas: totalRecargas, // Total de recargas
              has_recharge: hasRecharge, // Se teve recarga
              bloqueado: bloqueadoReal, // DIRETO DO BANCO
              categoria: categoriaNome ? { nome: categoriaNome } : null
            };
          } catch (error) {
            console.error(`Erro ao buscar info do chatbot ${cb.id}:`, error);
            // Mesmo em erro, usar valores diretos do chatbot
            return {
              ...cb,
              saldo_bbs: Number(cb.saldo_bbs) || 0,
              bbs_consumidos: Number(cb.bbs_consumidos) || 0,
              bloqueado: cb.bloqueado === true
            };
          }
        })
      );

      setChatbots(chatbotsComConsumoReal as any[] || []);

      // Calcular estatísticas de BBs (valores reais)
      const totalBBs = chatbotsComConsumoReal.reduce((sum, cb) => sum + ((cb as any).saldo_bbs || 0), 0);
      const totalBBsConsumidos = chatbotsComConsumoReal.reduce((sum, cb) => sum + (Number((cb as any).bbs_consumidos) || 0), 0);
      
      // Alertas apenas quando saldo é ≤20% do total do pacote
      const alertingChatbots = chatbotsComConsumoReal.filter(cb => {
        const saldo = (cb as any).saldo_bbs || 0;
        const totalPacote = (cb as any).pacote?.bbs_incluidos || 5000;
        const percentual = totalPacote > 0 ? (saldo / totalPacote) * 100 : 0;
        return (cb as any).bloqueado || percentual <= 20;
      }).length;

      // Buscar categorias - a nova policy permite ver categorias dos chatbots do usuário
      const { data: categoriasData, error: categoriasError } = await supabase
        .from('categorias')
        .select('id, nome')
        .order('nome');
      
      if (categoriasError) {
        console.error('[UserDashboard] Erro ao buscar categorias:', categoriasError);
      }
      
      console.log('[UserDashboard] Categorias carregadas:', categoriasData?.length || 0);
      setCategorias(categoriasData || []);

      // Buscar solicitações do usuário - com retry em caso de falha
      const fetchSolicitacoes = async (retries = 3): Promise<any[]> => {
        for (let i = 0; i < retries; i++) {
          try {
            // Buscar solicitações com relacionamento de chatbot
            const { data, error } = await supabase
              .from('solicitacoes_chatbot')
              .select(`
                *,
                chatbot:chatbots!solicitacoes_chatbot_chatbot_id_fkey (
                  nome
                )
              `)
              .eq('usuario_id', user.id)
              .order('criado_em', { ascending: false });
            
            if (error) throw error;
            return data || [];
          } catch (err) {
            console.error(`[UserDashboard] Tentativa ${i+1} de buscar solicitações falhou:`, err);
            if (i < retries - 1) {
              await new Promise(r => setTimeout(r, 500)); // Wait 500ms before retry
            }
          }
        }
        return [];
      };
      
      const solicitacoesData = await fetchSolicitacoes();
      console.log('[UserDashboard] Solicitações carregadas:', solicitacoesData.length);
      
      // Mapear todos os campos para a interface completa (incluindo chatbot relacionado)
      const solicitacoesFormatted: SolicitacaoChatbot[] = solicitacoesData.map((item: any) => ({
        id: item.id,
        nome_chatbot: item.nome_chatbot,
        descricao_funcional: item.descricao_funcional || '',
        area_atuacao: item.area_atuacao,
        estilo_visual: item.estilo_visual,
        preferencias_comportamento: item.preferencias_comportamento,
        preferencias_integracao: item.preferencias_integracao,
        status: (item.status as SolicitacaoChatbot['status']) || 'pendente',
        criado_em: item.criado_em,
        atualizado_em: item.atualizado_em || item.criado_em,
        observacoes_admin: item.observacoes_admin,
        tipo_solicitacao: item.tipo_solicitacao,
        urgencia: item.urgencia,
        chatbot_id: item.chatbot_id,
        descricao_erro: item.descricao_erro,
        chatbot: item.chatbot ? { nome: item.chatbot.nome } : undefined
      }));
      setSolicitacoes(solicitacoesFormatted);

      // Total de mensagens já calculado na busca de stats
      const totalMessages = chatbotsComConsumoReal.reduce((sum, cb) => {
        // Usamos a mesma RPC que já foi chamada
        return sum;
      }, 0);

      // Recalcular total de mensagens
      let totalMensagens = 0;
      for (const cb of chatbotsComConsumoReal) {
        const { data: statsData } = await supabase.rpc('get_chatbot_statistics', {
          p_chatbot_id: (cb as any).id,
          p_user_id: user.id,
          p_start_date: null,
          p_end_date: null
        });
        if (statsData?.[0]) {
          totalMensagens += Number(statsData[0].total_mensagens) || 0;
        }
      }

      setStats({
        totalChatbots: chatbotsComConsumoReal.length,
        totalConversations: totalMensagens,
        totalMessages: totalMensagens,
        totalBBs,
        totalBBsConsumidos: Math.round(totalBBsConsumidos * 100) / 100,
        alertingChatbots
      });

    } catch (error) {
      console.error('Erro ao buscar dados do usuário:', error);
      toast({
        title: "Erro",
        description: "Erro ao carregar seus dados",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleChatWithBot = (chatbot: UserChatbot) => {
    setActiveChatbot(chatbot);
    setChatModalOpen(true);
  };

  const handleEditChatbot = (chatbot: UserChatbot) => {
    setEditingChatbot(chatbot);
    setModalOpen(true);
  };

  const handleLogs = (chatbot: UserChatbot) => {
    setLogsChatbot(chatbot);
    setLogsModalOpen(true);
  };

  const handleIntegrationSettings = (chatbot: UserChatbot) => {
    setN8nChatbot(chatbot);
    setN8nModalOpen(true);
  };

  const handleStats = (chatbot: UserChatbot) => {
    setStatsChatbot(chatbot);
    setStatsModalOpen(true);
  };

  const handleRecharge = (chatbot: UserChatbot) => {
    setRechargeChatbot(chatbot);
    setRechargeModalOpen(true);
  };

  const handleRechargeFromChat = () => {
    if (activeChatbot) {
      setChatModalOpen(false);
      setRechargeChatbot(activeChatbot);
      setRechargeModalOpen(true);
    }
  };

  const handleRechargeSuccess = async () => {
    await fetchUserData();
    // Atualizar o chatbot ativo se existir
    if (activeChatbot) {
      const updatedChatbot = chatbots.find(cb => cb.id === activeChatbot.id);
      if (updatedChatbot) {
        setActiveChatbot(updatedChatbot);
      }
    }
  };

  const handleCopyIframe = async (chatbot: UserChatbot) => {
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

  const handleCreateChatbot = () => {
    setEditingChatbot(undefined);
    setModalOpen(true);
  };

  const handleModalSave = async (chatbotData: any) => {
    try {
      console.log('[UserDashboard] Salvando chatbot:', chatbotData);
      
      if (!user?.id) {
        toast({
          title: "Erro",
          description: "Usuário não autenticado",
          variant: "destructive",
        });
        return;
      }

      // CRÍTICO: Definir contexto do usuário para RLS
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      // Garantir que o chatbot é associado ao usuário atual
      const cleanData = {
        ...chatbotData,
        usuario_id: user.id, // Sempre associar ao usuário atual
        categoria_id: chatbotData.categoria_id || null,
        icone_url: chatbotData.icone_url || null,
        url_base: chatbotData.url_base || null,
      };

      if (editingChatbot?.id) {
        // Atualizar chatbot existente
        const { error } = await supabase
          .from('chatbots')
          .update(cleanData)
          .eq('id', editingChatbot.id);

        if (error) throw error;

        toast({
          title: "Sucesso",
          description: "Chatbot atualizado com sucesso!",
        });
      } else {
        // Criar novo chatbot
        const { data, error } = await supabase
          .from('chatbots')
          .insert([cleanData])
          .select()
          .single();

        if (error) throw error;

        if (!data) {
          throw new Error('Falha ao criar chatbot');
        }

        console.log('[UserDashboard] Chatbot criado:', data.id);

        // Criar permissões para o usuário
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
        const { error: permError } = await supabase
          .from('chatbot_permissoes')
          .insert([{
            chatbot_id: data.id,
            usuario_id: user.id,
            pode_editar: true,
            pode_personalizar: true,
            pode_copiar_embed: true,
            pode_mudar_modos: true,
            pode_ver_logs: true,
            pode_mudar_temperatura: true
          }]);

        if (permError) {
          console.error('[UserDashboard] Erro ao criar permissões:', permError);
        }

        toast({
          title: "Sucesso",
          description: "Chatbot criado com sucesso!",
        });
      }

      // Recarregar dados e fechar modal
      await fetchUserData();
      setModalOpen(false);
      setEditingChatbot(undefined);

    } catch (error: any) {
      console.error('[UserDashboard] Erro ao salvar chatbot:', error);
      toast({
        title: "Erro",
        description: error.message || "Erro ao salvar chatbot",
        variant: "destructive",
      });
    }
  };

  const formatBBs = (bbs: number) => {
    if (bbs >= 1000000) return `${(bbs / 1000000).toFixed(1)}M`;
    if (bbs >= 1000) return `${(bbs / 1000).toFixed(1)}K`;
    return bbs.toString();
  };

  return (
    <div className="bg-background">
      {/* Estatísticas do Usuário */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Meus Chatbots
            </CardTitle>
            <Bot className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{stats.totalChatbots}</div>
            <p className="text-xs text-muted-foreground">
              Chatbots configurados
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Saldo Total
            </CardTitle>
            <Coins className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{formatBBs(stats.totalBBs)} BBs</div>
            <p className="text-xs text-muted-foreground">
              Saldo restante consolidado
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              BBs Consumidos
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{formatBBs(stats.totalBBsConsumidos)}</div>
            <p className="text-xs text-muted-foreground">
              Total consumido
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Mensagens
            </CardTitle>
            <MessageSquare className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{stats.totalMessages.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              Total de mensagens
            </p>
          </CardContent>
        </Card>

        <Card className={`border-border bg-card ${stats.alertingChatbots > 0 ? 'border-destructive/50' : ''}`}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Alertas
            </CardTitle>
            <AlertTriangle className={`h-4 w-4 ${stats.alertingChatbots > 0 ? 'text-destructive' : 'text-muted-foreground'}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${stats.alertingChatbots > 0 ? 'text-destructive' : 'text-foreground'}`}>
              {stats.alertingChatbots}
            </div>
            <p className="text-xs text-muted-foreground">
              Chatbots com saldo baixo
            </p>
            <Button
              size="sm"
              variant={stats.alertingChatbots > 0 ? 'destructive' : 'outline'}
              className="w-full mt-2 gap-1"
              onClick={() => setAlertasModalOpen(true)}
            >
              <Eye className="w-3 h-3" />
              Ver Alertas
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Layout de duas colunas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna da Esquerda - Chatbots (2/3) */}
        <div className="lg:col-span-2">
          {selectedCategory ? (
            <Card className="border-border bg-card">
              <CardHeader>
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
                  <CardTitle className="text-foreground">{selectedCategory.nome}</CardTitle>
                  <CardDescription className="text-muted-foreground">
                    Seus chatbots nesta categoria
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 auto-rows-fr items-stretch">
                  {chatbots
                    .filter(c => selectedCategory.id === 'sem-categoria' 
                      ? !c.categoria_id 
                      : c.categoria_id === selectedCategory.id)
                    .map(chatbot => (
                      <ChatbotCard
                        key={chatbot.id}
                        chatbot={{
                          ...chatbot,
                          has_recharge: chatbot.has_recharge,
                          pacote: chatbot.pacote ? {
                            ...chatbot.pacote,
                            bbs_incluidos: chatbot.total_bbs_real || chatbot.pacote.bbs_incluidos
                          } : undefined
                        }}
                        categorias={categorias}
                        onEdit={handleEditChatbot}
                        onChat={handleChatWithBot}
                        onLogs={handleLogs}
                        onCopyIframe={handleCopyIframe}
                        onIntegrationSettings={handleIntegrationSettings}
                        isAdmin={false}
                      />
                    ))}
                </div>
                {chatbots.filter(c => selectedCategory.id === 'sem-categoria' 
                  ? !c.categoria_id 
                  : c.categoria_id === selectedCategory.id).length === 0 && (
                  <div className="text-center py-12">
                    <Bot className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">Nenhum chatbot nesta categoria</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="border-border bg-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-foreground">Meus Chatbots</CardTitle>
                    <CardDescription className="text-muted-foreground">
                      Chatbots atribuídos a você pelo administrador
                    </CardDescription>
                  </div>
                  <Button 
                    onClick={() => {
                      setSolicitarChatbot(null);
                      setSolicitarModalOpen(true);
                    }}
                    variant="outline"
                  >
                    <MessageSquare className="h-4 w-4 mr-2" />
                    Solicitar ao Admin
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">Carregando chatbots...</p>
                  </div>
                ) : chatbots.length === 0 ? (
                  <div className="text-center py-12">
                    <Bot className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-foreground mb-2">
                      Nenhum chatbot atribuído
                    </h3>
                    <p className="text-muted-foreground mb-6">
                      Solicite um chatbot ao administrador para começar.
                    </p>
                    <Button 
                      onClick={() => {
                        setSolicitarChatbot(null);
                        setSolicitarModalOpen(true);
                      }}
                      variant="outline"
                    >
                      <MessageSquare className="h-4 w-4 mr-2" />
                      Solicitar ao Admin
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 auto-rows-fr items-stretch">
                    {chatbots.map(chatbot => (
                      <ChatbotCard
                        key={chatbot.id}
                        chatbot={{
                          ...chatbot,
                          has_recharge: chatbot.has_recharge,
                          total_bbs_real: chatbot.total_bbs_real,
                          pacote_bbs_original: chatbot.pacote_bbs_original,
                          total_recargas: chatbot.total_recargas,
                          pacote: chatbot.pacote ? {
                            ...chatbot.pacote,
                            bbs_incluidos: chatbot.total_bbs_real || chatbot.pacote.bbs_incluidos
                          } : undefined
                        }}
                        categorias={categorias}
                        onEdit={() => {}}
                        onChat={handleChatWithBot}
                        onCopyIframe={handleCopyIframe}
                        onStats={handleStats}
                        onRecharge={handleRecharge}
                        isAdmin={false}
                        canEdit={false}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Coluna da Direita - Solicitações (1/3) */}
        <div className="lg:col-span-1">
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="text-foreground">Minhas Solicitações</CardTitle>
              <CardDescription className="text-muted-foreground">
                Acompanhe o status das suas solicitações
              </CardDescription>
            </CardHeader>
            <CardContent>
              {solicitacoes.length === 0 ? (
                <div className="text-center py-8">
                  <Inbox className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">
                    Nenhuma solicitação enviada
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {solicitacoes.map((solicitacao) => {
                    // Helper para obter badge de tipo
                    const getTipoBadge = (tipo?: string) => {
                      const tipos: Record<string, { label: string, className: string }> = {
                        novo_chatbot: { label: 'Novo Chatbot', className: 'bg-primary/10 text-primary border-primary/30' },
                        editar_chatbot: { label: 'Editar Chatbot', className: 'bg-amber-500/10 text-amber-600 border-amber-500/30' },
                        reportar_erro: { label: 'Erro Reportado', className: 'bg-destructive/10 text-destructive border-destructive/30' },
                        recarga: { label: 'Recarga', className: 'bg-green-500/10 text-green-600 border-green-500/30' },
                        outro: { label: 'Outro', className: 'bg-muted text-muted-foreground border-border' },
                      };
                      const config = tipos[tipo || 'novo_chatbot'] || tipos.novo_chatbot;
                      return <Badge variant="outline" className={config.className}>{config.label}</Badge>;
                    };

                    // Helper para obter badge de urgência
                    const getUrgenciaBadge = (urgencia?: string) => {
                      if (!urgencia || urgencia === 'normal') return null;
                      if (urgencia === 'alta') {
                        return <Badge variant="destructive" className="text-xs">Alta</Badge>;
                      }
                      return <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600">Baixa</Badge>;
                    };

                    // Helper para obter badge de status
                    const getStatusBadge = (status: string) => {
                      switch (status) {
                        case 'pendente':
                          return (
                            <Badge variant="outline" className="border-amber-500 text-amber-500 text-xs">
                              <Clock className="h-3 w-3 mr-1" />
                              Pendente
                            </Badge>
                          );
                        case 'em_analise':
                          return (
                            <Badge variant="outline" className="border-blue-500 text-blue-500 text-xs">
                              <Clock className="h-3 w-3 mr-1" />
                              Em Análise
                            </Badge>
                          );
                        case 'aprovado':
                          return (
                            <Badge variant="outline" className="border-green-500 text-green-500 text-xs">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Aprovado
                            </Badge>
                          );
                        case 'rejeitado':
                          return (
                            <Badge variant="outline" className="border-red-500 text-red-500 text-xs">
                              <XCircle className="h-3 w-3 mr-1" />
                              Rejeitado
                            </Badge>
                          );
                        case 'concluido':
                          return (
                            <Badge variant="outline" className="border-green-600 text-green-600 text-xs">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Concluído
                            </Badge>
                          );
                        default:
                          return <Badge variant="secondary">{status}</Badge>;
                      }
                    };

                    return (
                      <div key={solicitacao.id} className="p-3 border border-border rounded-lg bg-background">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-foreground text-sm truncate">{solicitacao.nome_chatbot}</h4>
                            <div className="flex items-center gap-1 mt-1 flex-wrap">
                              {getTipoBadge(solicitacao.tipo_solicitacao)}
                              {getUrgenciaBadge(solicitacao.urgencia)}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(solicitacao.criado_em).toLocaleDateString('pt-BR')}
                            </p>
                          </div>
                          <div className="flex-shrink-0">
                            {getStatusBadge(solicitacao.status)}
                          </div>
                        </div>
                        
                        {solicitacao.observacoes_admin && (
                          <div className="mt-2 p-2 bg-amber-500/10 border border-amber-500/30 rounded text-xs text-amber-600">
                            <span className="font-semibold">Obs Admin:</span> {solicitacao.observacoes_admin}
                          </div>
                        )}

                        {/* Botão Ver Detalhes com Dialog */}
                        <div className="mt-2 pt-2 border-t border-border">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm" className="w-full">
                                <Eye className="h-3 w-3 mr-1" />
                                Ver Detalhes
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                              <DialogHeader>
                                <DialogTitle className="flex items-center gap-2">
                                  <FileText className="h-5 w-5" />
                                  Detalhes da Solicitação
                                </DialogTitle>
                              </DialogHeader>
                              <div className="space-y-4 mt-4">
                                {/* Tipo e Status */}
                                <div className="flex items-center gap-2 flex-wrap">
                                  {getTipoBadge(solicitacao.tipo_solicitacao)}
                                  {getUrgenciaBadge(solicitacao.urgencia)}
                                  {getStatusBadge(solicitacao.status)}
                                </div>

                                {/* Chatbot Selecionado (quando aplicável) */}
                                {solicitacao.chatbot?.nome && (
                                  <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
                                    <h4 className="font-semibold text-primary text-sm mb-1">Chatbot Selecionado</h4>
                                    <p className="font-medium">{solicitacao.chatbot.nome}</p>
                                  </div>
                                )}

                                {/* Nome/Assunto */}
                                <div>
                                  <h4 className="font-semibold text-sm text-muted-foreground">Nome / Assunto</h4>
                                  <p className="text-foreground">{solicitacao.nome_chatbot}</p>
                                </div>

                                {/* Descrição Funcional */}
                                <div>
                                  <h4 className="font-semibold text-sm text-muted-foreground">Descrição</h4>
                                  <p className="text-foreground">{solicitacao.descricao_funcional}</p>
                                </div>

                                {/* Área de Atuação */}
                                <div>
                                  <h4 className="font-semibold text-sm text-muted-foreground">Área de Atuação</h4>
                                  <p className="text-foreground">{solicitacao.area_atuacao}</p>
                                </div>

                                {/* Descrição do Erro (tipo reportar_erro) */}
                                {solicitacao.descricao_erro && (
                                  <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                                    <h4 className="font-semibold text-destructive text-sm mb-1">Descrição do Erro</h4>
                                    <p className="text-foreground">{solicitacao.descricao_erro}</p>
                                  </div>
                                )}

                                {/* Estilo Visual */}
                                {solicitacao.estilo_visual && (
                                  <div>
                                    <h4 className="font-semibold text-sm text-muted-foreground">Estilo Visual</h4>
                                    <p className="text-foreground">{solicitacao.estilo_visual}</p>
                                  </div>
                                )}

                                {/* Preferências de Comportamento */}
                                {solicitacao.preferencias_comportamento && (
                                  <div>
                                    <h4 className="font-semibold text-sm text-muted-foreground">Preferências de Comportamento</h4>
                                    <p className="text-foreground">{solicitacao.preferencias_comportamento}</p>
                                  </div>
                                )}

                                {/* Preferências de Integração */}
                                {solicitacao.preferencias_integracao && (
                                  <div>
                                    <h4 className="font-semibold text-sm text-muted-foreground">Preferências de Integração</h4>
                                    <p className="text-foreground">{solicitacao.preferencias_integracao}</p>
                                  </div>
                                )}

                                {/* Data de envio */}
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                  <Calendar className="h-4 w-4" />
                                  <span>Enviado em: {new Date(solicitacao.criado_em).toLocaleString('pt-BR')}</span>
                                </div>

                                {/* Última atualização */}
                                {solicitacao.atualizado_em && solicitacao.atualizado_em !== solicitacao.criado_em && (
                                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Clock className="h-4 w-4" />
                                    <span>Atualizado em: {new Date(solicitacao.atualizado_em).toLocaleString('pt-BR')}</span>
                                  </div>
                                )}

                                {/* Observações do Administrador */}
                                {solicitacao.observacoes_admin && (
                                  <div className="p-3 bg-amber-500/10 rounded-lg border border-amber-500/20">
                                    <h4 className="font-semibold text-amber-600 text-sm mb-1">Observações do Administrador</h4>
                                    <p className="text-foreground">{solicitacao.observacoes_admin}</p>
                                  </div>
                                )}
                              </div>
                            </DialogContent>
                          </Dialog>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modais */}
      <EnhancedChatbotModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        chatbot={editingChatbot}
        categorias={categorias}
        onSave={handleModalSave}
      />

      <ChatbotChat
        isOpen={chatModalOpen}
        onClose={() => setChatModalOpen(false)}
        chatbot={activeChatbot}
        onRecharge={handleRechargeFromChat}
      />

      <EnhancedChatbotLogs
        isOpen={logsModalOpen}
        onClose={() => setLogsModalOpen(false)}
        chatbot={logsChatbot}
      />

      <N8nIntegrationModal
        isOpen={n8nModalOpen}
        onClose={() => setN8nModalOpen(false)}
        chatbot={n8nChatbot}
        onSaved={fetchUserData}
      />


      {/* Modal de Gerenciamento de Categorias */}
      <CategoryManager
        isOpen={categoryManagerOpen}
        onClose={() => setCategoryManagerOpen(false)}
        categorias={categorias}
        onRefresh={fetchUserData}
      />

      {/* Modal de Estatísticas */}
      <ChatbotStatsModal
        isOpen={statsModalOpen}
        onClose={() => setStatsModalOpen(false)}
        chatbot={statsChatbot}
      />

      {/* Modal de Recarga */}
      <RechargeModal
        isOpen={rechargeModalOpen}
        onClose={() => setRechargeModalOpen(false)}
        chatbot={rechargeChatbot}
        onSuccess={handleRechargeSuccess}
      />

      {/* Modal de Solicitar (novo com opções) */}
      <SolicitarModal
        isOpen={solicitarModalOpen}
        onClose={() => {
          setSolicitarModalOpen(false);
          setSolicitarChatbot(null);
        }}
        onSuccess={fetchUserData}
        chatbotId={solicitarChatbot?.id}
        chatbotNome={solicitarChatbot?.nome}
      />

      {/* Modal de Alertas */}
      <AlertasModal
        open={alertasModalOpen}
        onOpenChange={setAlertasModalOpen}
        chatbots={chatbots.filter(cb => {
          const saldo = cb.saldo_bbs || 0;
          const totalPacote = (cb.pacote as any)?.bbs_incluidos || 5000;
          const percentual = totalPacote > 0 ? (saldo / totalPacote) * 100 : 0;
          return cb.bloqueado || percentual <= 20;
        }).map(cb => ({
          id: cb.id,
          nome: cb.nome,
          icone_url: cb.icone_url,
          saldo_bbs: cb.saldo_bbs || 0,
          bbs_consumidos: Number(cb.bbs_consumidos) || 0,
          bloqueado: cb.bloqueado || false,
          pacote: cb.pacote ? {
            tipo: cb.pacote.tipo,
            nome: cb.pacote.nome,
            bbs_incluidos: (cb.pacote as any).bbs_incluidos || 5000
          } : undefined
        }))}
        onRecharge={(chatbot) => {
          setAlertasModalOpen(false);
          const fullChatbot = chatbots.find(c => c.id === chatbot.id);
          if (fullChatbot) {
            setRechargeChatbot(fullChatbot);
            setRechargeModalOpen(true);
          }
        }}
        onStats={(chatbot) => {
          setAlertasModalOpen(false);
          const fullChatbot = chatbots.find(c => c.id === chatbot.id);
          if (fullChatbot) {
            setStatsChatbot(fullChatbot);
            setStatsModalOpen(true);
          }
        }}
      />
    </div>
  );
}
