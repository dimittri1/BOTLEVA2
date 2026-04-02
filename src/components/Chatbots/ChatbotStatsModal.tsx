import { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from '@/integrations/supabase/client';
import { stripHtml } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { 
  MessageSquare, 
  Coins, 
  Calendar, 
  TrendingUp, 
  Loader2,
  BarChart3,
  Eye,
  Clock,
  ArrowRight,
  CalendarDays,
  AlertTriangle,
  Search,
  ChevronRight,
  Circle,
  CheckCheck,
  Bot,
  Download,
  X,
  RefreshCw,
  User,
  ArrowLeft,
  Minimize2,
  Maximize2,
  Tag,
  History
} from 'lucide-react';
import PackageBadge from './PackageBadge';
import TopicsSection from './TopicsSection';
import MonthlySummarySection from './MonthlySummarySection';
import { format, formatDistanceToNow, subDays, subWeeks, subMonths, startOfDay, endOfDay } from 'date-fns';
import { pt } from 'date-fns/locale';
import DOMPurify from 'dompurify';
import { downloadConversationHTML, downloadSummaryHTML } from '@/utils/htmlExport';

interface ChatbotStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatbot: {
    id: string;
    nome: string;
    pacote_id?: string;
    saldo_bbs?: number;
    bbs_consumidos?: number;
    bloqueado?: boolean;
    pacote?: { tipo: string; nome: string; bbs_incluidos?: number };
    total_bbs_real?: number;
    pacote_bbs_original?: number;
    total_recargas?: number;
    has_recharge?: boolean;
  } | null;
}

interface StatsData {
  totalMensagens: number;
  totalBBsConsumidos: number;
  totalTokens: number;
  ultimaInteracao: string | null;
  saldoAtual: number;
  pacoteBBsIncluidos: number;
  bloqueado: boolean;
}

interface LogEntry {
  id: string;
  mensagem: string;
  resposta: string | null;
  tokens: number;
  criado_em: string;
  modo: string;
  bb_consumido: number;
  sessao_id: string;
}

interface ConversationSession {
  sessao_id: string;
  messages: LogEntry[];
  modo: string;
  dominio: string;
  origem: string;
  first_message: string;
  last_message: string;
  total_bbs: number;
  is_read: boolean;
}

export default function ChatbotStatsModal({ isOpen, onClose, chatbot }: ChatbotStatsModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState<StatsData | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [topicFilter, setTopicFilter] = useState<string | null>(null);
  const [topicSessionIds, setTopicSessionIds] = useState<string[] | null>(null);
  const [loadingTopicFilter, setLoadingTopicFilter] = useState(false);

  // Conversation detail modal
  const [selectedSession, setSelectedSession] = useState<ConversationSession | null>(null);
  const [conversationModalOpen, setConversationModalOpen] = useState(false);
  const [summaryText, setSummaryText] = useState<string>('');
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [summaryProgress, setSummaryProgress] = useState(0);
  const [summaryMinimized, setSummaryMinimized] = useState(false);
  
  // Period summary modal
  const [periodSummaryOpen, setPeriodSummaryOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<'day' | 'week' | 'month'>('day');
  const [periodSummaryText, setPeriodSummaryText] = useState('');
  const [loadingPeriodSummary, setLoadingPeriodSummary] = useState(false);
  const [periodProgress, setPeriodProgress] = useState(0);
  const [periodSummaryMinimized, setPeriodSummaryMinimized] = useState(false);
  
  // No data dialog - shows when selected period has no data but other data exists
  const [noDataDialogOpen, setNoDataDialogOpen] = useState(false);
  const [availableDateRange, setAvailableDateRange] = useState<{ oldest: Date; newest: Date } | null>(null);
  
  // Read sessions tracking
  const [readSessions, setReadSessions] = useState<Set<string>>(new Set());

  // Load read sessions from localStorage
  useEffect(() => {
    if (chatbot?.id) {
      const stored = localStorage.getItem(`read-sessions-stats-${chatbot.id}`);
      if (stored) {
        setReadSessions(new Set(JSON.parse(stored)));
      }
    }
  }, [chatbot?.id]);

  const markSessionAsRead = (sessionId: string) => {
    const newReadSessions = new Set(readSessions);
    newReadSessions.add(sessionId);
    setReadSessions(newReadSessions);
    if (chatbot?.id) {
      localStorage.setItem(`read-sessions-stats-${chatbot.id}`, JSON.stringify([...newReadSessions]));
    }
  };

  useEffect(() => {
    if (isOpen && chatbot?.id) {
      setSearchTerm('');
      setTopicFilter(null);
      setTopicSessionIds(null);
      setLoadingTopicFilter(false);
      fetchAllData();
    }
  }, [isOpen, chatbot?.id]);


  // Real-time updates
  useEffect(() => {
    if (!isOpen || !chatbot?.id) return;
    
    const channel = supabase
      .channel('stats-logs-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'logs_chatbot',
          filter: `chatbot_id=eq.${chatbot.id}`
        },
        (payload) => {
          const newLog = payload.new as any;
          setLogs(prev => [{
            id: newLog.id,
            mensagem: newLog.mensagem,
            resposta: newLog.resposta,
            tokens: newLog.tokens || 0,
            criado_em: newLog.criado_em,
            modo: newLog.modo || 'conversa',
            bb_consumido: Number(newLog.bb_consumido) || 0.1,
            sessao_id: newLog.sessao_id || `single-${newLog.id}`
          }, ...prev]);
          toast({ title: 'Nova mensagem recebida', duration: 2000 });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isOpen, chatbot?.id]);

  const ensureRlsContext = async () => {
    if (!user?.id) return;

    const { error } = await supabase.rpc('set_current_user_id', { user_uuid: user.id });
    if (error) {
      console.error('[ChatbotStatsModal] Falha ao definir contexto RLS:', error);
      throw error;
    }
  };

  const mapLogRow = (l: any): LogEntry => ({
    id: l.id,
    mensagem: l.mensagem,
    resposta: l.resposta,
    tokens: l.tokens || 0,
    criado_em: l.criado_em,
    modo: l.modo || 'conversa',
    bb_consumido: Number(l.bb_consumido) || 0.1,
    sessao_id: l.sessao_id || `single-${l.id}`,
  });

  const fetchAllData = async () => {
    if (!chatbot?.id || !user?.id) return;

    setLoading(true);
    try {
      // Regra: não limitar por tempo (evita “0 conversas” quando o último uso é antigo)
      const startDateIso = '1970-01-01T00:00:00.000Z';
      const endDateIso = new Date().toISOString();
      const endDateDay = endDateIso.split('T')[0];

      // 1) Estatísticas
      await ensureRlsContext();
      const { data: statsData, error: statsError } = await supabase.rpc('get_chatbot_statistics', {
        p_chatbot_id: chatbot.id,
        p_user_id: user.id,
        p_start_date: null,
        p_end_date: endDateDay,
      });

      if (statsError) {
        console.error('[ChatbotStatsModal] Erro ao buscar estatísticas:', statsError);
        throw statsError;
      }

      const statsRow = statsData?.[0];
      if (statsRow) {
        setStats({
          totalMensagens: Number(statsRow.total_mensagens) || 0,
          totalBBsConsumidos: Number(statsRow.total_bbs_consumidos) || 0,
          totalTokens: Number(statsRow.total_tokens) || 0,
          ultimaInteracao: statsRow.ultima_interacao,
          saldoAtual: Number(statsRow.saldo_atual) || 0,
          pacoteBBsIncluidos: Number(statsRow.pacote_bbs_incluidos) || 5000,
          bloqueado: statsRow.bloqueado || false,
        });
      }

      // 2) Logs / conversas
      await ensureRlsContext();
      const { data: logsData, error: logsError } = await supabase.rpc('get_chatbot_logs', {
        p_chatbot_id: chatbot.id,
        p_user_id: user.id,
        p_start_date: startDateIso,
        p_end_date: endDateIso,
        p_limit: 5000,
      });

      if (logsError) {
        console.error('[ChatbotStatsModal] Erro ao buscar logs (RPC):', logsError);
        throw logsError;
      }

      const mapped = (logsData || []).map(mapLogRow);
      setLogs(mapped);

      // 3) Se stats diz que existe histórico, mas o RPC devolveu vazio, tentar SELECT direto
      const totalMensagensStats = Number(statsRow?.total_mensagens || 0);
      if (mapped.length === 0 && totalMensagensStats > 0) {
        console.warn(
          '[ChatbotStatsModal] RPC get_chatbot_logs retornou 0, mas stats.total_mensagens > 0. Tentando fallback SELECT...',
          { chatbotId: chatbot.id, totalMensagensStats }
        );

        await ensureRlsContext();
        const { data: raw, error: rawError } = await supabase
          .from('logs_chatbot')
          .select('id,mensagem,resposta,tokens,criado_em,modo,bb_consumido,sessao_id')
          .eq('chatbot_id', chatbot.id)
          .order('criado_em', { ascending: false })
          .limit(5000);

        if (rawError) {
          console.error('[ChatbotStatsModal] Erro ao buscar logs (fallback SELECT):', rawError);
          throw rawError;
        }

        setLogs((raw || []).map(mapLogRow));
      }
    } catch (error: any) {
      console.error('[ChatbotStatsModal] Erro ao buscar dados:', error);
      toast({
        title: 'Erro ao carregar conversas',
        description:
          error?.message ||
          'Não foi possível carregar as estatísticas e/ou conversas. Verifique permissões (RLS) e tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  // Group logs by session
  const conversationSessions = useMemo(() => {
    const sessions: Record<string, ConversationSession> = {};
    
    logs.forEach((log) => {
      const sessionId = log.sessao_id || `single-${log.id}`;
      
      if (!sessions[sessionId]) {
        sessions[sessionId] = {
          sessao_id: sessionId,
          messages: [],
          modo: log.modo || 'conversa',
          dominio: 'app-interno',
          origem: 'app',
          first_message: log.criado_em,
          last_message: log.criado_em,
          total_bbs: 0,
          is_read: readSessions.has(sessionId)
        };
      }
      
      sessions[sessionId].messages.push(log);
      sessions[sessionId].total_bbs += log.bb_consumido || 0.1;
      
      if (new Date(log.criado_em) < new Date(sessions[sessionId].first_message)) {
        sessions[sessionId].first_message = log.criado_em;
      }
      if (new Date(log.criado_em) > new Date(sessions[sessionId].last_message)) {
        sessions[sessionId].last_message = log.criado_em;
      }
    });
    
    // Sort messages within each session
    Object.values(sessions).forEach(session => {
      session.messages.sort((a, b) => 
        new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime()
      );
      session.is_read = readSessions.has(session.sessao_id);
    });
    
    // Sort sessions by last message (newest first)
    return Object.values(sessions).sort((a, b) => 
      new Date(b.last_message).getTime() - new Date(a.last_message).getTime()
    );
  }, [logs, readSessions]);

  // Filter sessions by search term and topic filter
  const filteredSessions = useMemo(() => {
    let sessions = conversationSessions;

    // Apply topic filter (SEMÂNTICO): filtra apenas quando temos sessionIds válidos.
    // Isso evita “0 conversas” por matching de palavras.
    if (topicFilter && topicSessionIds && topicSessionIds.length > 0) {
      const allowed = new Set(topicSessionIds);
      sessions = sessions.filter((session) => allowed.has(session.sessao_id));
    }

    // Apply search filter
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      sessions = sessions.filter(
        (session) =>
          session.messages.some(
            (msg) => msg.mensagem?.toLowerCase().includes(term) || msg.resposta?.toLowerCase().includes(term)
          ) || session.sessao_id.toLowerCase().includes(term)
      );
    }

    return sessions;
  }, [conversationSessions, searchTerm, topicFilter, topicSessionIds]);

  // Handle topic click - filter conversations by topic (semântico, sem “0” falso)
  const handleTopicClick = async (topic: string) => {
    if (!chatbot?.id) return;

    setTopicFilter(topic);
    setSearchTerm('');
    setTopicSessionIds(null);
    setLoadingTopicFilter(true);

    try {
      const { data, error } = await supabase.functions.invoke('topic-conversations', {
        body: {
          chatbotId: chatbot.id,
          topic,
          maxSessions: 200,
        },
      });

      if (error) throw error;

      const sessionIds = (data?.sessionIds || []) as string[];
      if (sessionIds.length === 0) {
        // Não filtra (mostra tudo) para nunca “zerar” indevidamente
        setTopicSessionIds(null);
        toast({
          title: 'Tema selecionado',
          description: 'Não foi possível filtrar automaticamente; mostrando todas as conversas.',
        });
      } else {
        setTopicSessionIds(sessionIds);
      }
    } catch (error) {
      console.error('[ChatbotStatsModal] Erro ao filtrar por tema (topic-conversations):', error);
      setTopicSessionIds(null);
      toast({
        title: 'Erro ao filtrar por tema',
        description: 'Falha ao carregar conversas do tema. Mostrando todas as conversas.',
        variant: 'destructive',
      });
    } finally {
      setLoadingTopicFilter(false);
    }
  };

  // Clear topic filter
  const clearTopicFilter = () => {
    setTopicFilter(null);
    setTopicSessionIds(null);
    setLoadingTopicFilter(false);
  };

  // Get date range for period
  const getPeriodDates = (period: 'day' | 'week' | 'month') => {
    const now = new Date();
    const end = endOfDay(now);
    let start: Date;
    
    switch (period) {
      case 'day':
        start = startOfDay(now);
        break;
      case 'week':
        start = startOfDay(subWeeks(now, 1));
        break;
      case 'month':
        start = startOfDay(subMonths(now, 1));
        break;
    }
    
    return { start, end };
  };

  // Get sessions for period
  const getSessionsForPeriod = (period: 'day' | 'week' | 'month') => {
    const { start, end } = getPeriodDates(period);
    return conversationSessions.filter(session => {
      const sessionDate = new Date(session.first_message);
      return sessionDate >= start && sessionDate <= end;
    });
  };

  // Get available data range
  const getAvailableDataRange = () => {
    if (conversationSessions.length === 0) return null;
    
    const sorted = [...conversationSessions].sort((a, b) => 
      new Date(a.first_message).getTime() - new Date(b.first_message).getTime()
    );
    
    return {
      oldest: new Date(sorted[0].first_message),
      newest: new Date(sorted[sorted.length - 1].first_message)
    };
  };

  // Open conversation detail
  const openConversation = (session: ConversationSession) => {
    setSelectedSession(session);
    setConversationModalOpen(true);
    markSessionAsRead(session.sessao_id);
    setSummaryText('');
    setSummaryMinimized(false);
  };

  // Simulate progress
  const simulateProgress = (setProgress: (v: number) => void, onComplete: () => void) => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15;
      if (progress >= 90) {
        progress = 90;
        clearInterval(interval);
      }
      setProgress(Math.min(progress, 90));
    }, 300);
    
    return () => {
      clearInterval(interval);
      setProgress(100);
      setTimeout(onComplete, 200);
    };
  };

  // Generate summary for selected conversation
  const generateConversationSummary = async () => {
    if (!selectedSession || !chatbot?.id) return;

    setLoadingSummary(true);
    setSummaryProgress(0);
    setSummaryMinimized(false);
    
    const complete = simulateProgress(setSummaryProgress, () => {
      setSummaryProgress(100);
    });

    try {
      const { data, error } = await supabase.functions.invoke('summarize-logs', {
        body: {
          chatbotId: chatbot.id,
          filterType: 'session',
          sessionId: selectedSession.sessao_id,
        },
      });

      complete();

      if (error) throw error;
      
      // Clean markdown from response
      const cleanedSummary = (data?.summary || 'Não foi possível gerar o resumo.')
        .replace(/#{1,6}\s*/g, '')
        .replace(/\*\*/g, '')
        .replace(/\*/g, '');
      
      setSummaryText(cleanedSummary);
    } catch (error) {
      console.error('Erro ao gerar resumo:', error);
      toast({
        title: 'Erro',
        description: 'Erro ao gerar resumo com IA',
        variant: 'destructive'
      });
      setSummaryText('Erro ao gerar resumo. Tente novamente.');
    } finally {
      setLoadingSummary(false);
    }
  };

  // Generate period summary
  const generatePeriodSummary = async (forceAllData = false) => {
    if (!chatbot?.id) return;
    
    let sessions = getSessionsForPeriod(selectedPeriod);
    let start: Date;
    let end: Date;
    
    if (forceAllData || sessions.length === 0) {
      const dataRange = getAvailableDataRange();
      
      if (!dataRange) {
        toast({
          title: 'Sem conversas',
          description: 'Não há conversas disponíveis para resumir.',
          variant: 'destructive'
        });
        return;
      }
      
      if (!forceAllData && sessions.length === 0) {
        // Show dialog to allow user to resume available data
        setAvailableDateRange(dataRange);
        setNoDataDialogOpen(true);
        return;
      }
      
      // Use all available data
      start = dataRange.oldest;
      end = dataRange.newest;
      sessions = conversationSessions;
    } else {
      const dates = getPeriodDates(selectedPeriod);
      start = dates.start;
      end = dates.end;
    }
    
    setNoDataDialogOpen(false);
    setLoadingPeriodSummary(true);
    setPeriodProgress(0);
    setPeriodSummaryMinimized(false);
    setPeriodSummaryOpen(true);
    
    const complete = simulateProgress(setPeriodProgress, () => {
      setPeriodProgress(100);
    });

    try {
      const { data, error } = await supabase.functions.invoke('summarize-logs', {
        body: {
          chatbotId: chatbot.id,
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          filterType: 'period',
        },
      });

      complete();

      if (error) throw error;
      
      // Clean markdown from response
      const cleanedSummary = (data?.summary || 'Não foi possível gerar o resumo.')
        .replace(/#{1,6}\s*/g, '')
        .replace(/\*\*/g, '')
        .replace(/\*/g, '');
      
      setPeriodSummaryText(cleanedSummary);
    } catch (error) {
      console.error('Erro ao gerar resumo do período:', error);
      toast({
        title: 'Erro',
        description: 'Erro ao gerar resumo com IA',
        variant: 'destructive'
      });
      setPeriodSummaryText('Erro ao gerar resumo. Tente novamente.');
    } finally {
      setLoadingPeriodSummary(false);
    }
  };

  // Export conversation as HTML
  const exportConversation = () => {
    if (!selectedSession) return;
    downloadConversationHTML(chatbot?.nome || 'Chatbot', selectedSession);
    toast({ title: 'Conversa exportada com sucesso!' });
  };

  // Download summary as HTML
  const downloadSummary = () => {
    if (!summaryText || !selectedSession) return;
    const dateLabel = format(new Date(selectedSession.first_message), 'dd-MM-yyyy', { locale: pt });
    downloadSummaryHTML(chatbot?.nome || 'Chatbot', dateLabel, summaryText);
    toast({ title: 'Resumo exportado com sucesso!' });
  };

  // Download period summary as HTML
  const downloadPeriodSummary = () => {
    if (!periodSummaryText) return;
    const periodLabels = { day: 'Dia', week: 'Semana', month: 'Mês' };
    const dateLabel = format(new Date(), 'dd-MM-yyyy', { locale: pt });
    downloadSummaryHTML(
      chatbot?.nome || 'Chatbot', 
      dateLabel, 
      periodSummaryText, 
      `Resumo do ${periodLabels[selectedPeriod]}`
    );
    toast({ title: 'Resumo exportado com sucesso!' });
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'Nunca';
    return new Date(dateStr).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };


  if (!chatbot) return null;

  // CRÍTICO: Usar consumo REAL dos logs como fonte única de verdade
  const consumidoTotal = stats?.totalBBsConsumidos ?? chatbot.bbs_consumidos ?? 0;
  const pacoteOriginal = chatbot.pacote_bbs_original ?? chatbot.pacote?.bbs_incluidos ?? 5000;
  const totalRecargas = chatbot.total_recargas ?? 0;
  const totalPacote = chatbot.total_bbs_real ?? (pacoteOriginal + totalRecargas);
  
  // FONTE ÚNICA: Saldo = Total - Consumido (nunca usar saldo_bbs do banco diretamente)
  const saldoAtual = Math.max(0, totalPacote - consumidoTotal);
  const percentage = totalPacote > 0 ? Math.round((saldoAtual / totalPacote) * 100) : 0;
  const unreadCount = filteredSessions.filter(s => !s.is_read).length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-3">
            <BarChart3 className="w-5 h-5 text-primary" />
            Estatísticas: {chatbot.nome}
          </DialogTitle>
          <DialogDescription>
            Acompanhe o desempenho e consumo do seu chatbot
          </DialogDescription>
        </DialogHeader>

        {/* Package Info */}
        <div className="py-3 border-b border-border flex-shrink-0">
          <PackageBadge
            packageType={chatbot.pacote?.tipo as any}
            packageName={chatbot.pacote?.nome}
            saldoBBs={saldoAtual}
            consumidoBBs={consumidoTotal}
            totalBBs={totalPacote}
            pacoteBBsOriginal={pacoteOriginal}
            totalRecargas={chatbot.total_recargas}
            bloqueado={stats?.bloqueado ?? chatbot.bloqueado}
            size="md"
            showProgress={true}
            showConsumo={true}
            hasRecharge={chatbot.has_recharge}
          />
          {(stats?.bloqueado || chatbot.bloqueado) && (
            <div className="mt-2 flex items-center gap-2 text-red-500 text-sm">
              <AlertTriangle className="w-4 h-4" />
              <span>Chatbot bloqueado por falta de saldo. Faça uma recarga para continuar.</span>
            </div>
          )}
        </div>

        {/* Expiration Warning */}
        <Alert className="border-amber-500/50 bg-amber-500/10 flex-shrink-0">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertDescription className="text-amber-600 dark:text-amber-400 text-sm">
            As mensagens são eliminadas automaticamente após 31 dias.
          </AlertDescription>
        </Alert>


        <Tabs defaultValue="overview" className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid w-full grid-cols-3 flex-shrink-0">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Visão Geral
            </TabsTrigger>
            <TabsTrigger value="conversations" className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Conversas
              {filteredSessions.length > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs">
                  {filteredSessions.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="analysis" className="flex items-center gap-2">
              <Tag className="h-4 w-4" />
              Análise
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="flex-1 overflow-auto mt-4">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : stats ? (
              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-primary" />
                      Total de Mensagens
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold">{stats.totalMensagens.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground mt-1">Total geral</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Coins className="w-4 h-4 text-amber-500" />
                      BBs Consumidos
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold text-amber-600">{stats.totalBBsConsumidos.toFixed(2)} BBs</p>
                    <p className="text-xs text-muted-foreground mt-1">Total geral</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-blue-500" />
                      Conversas
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold">{conversationSessions.length}</p>
                    <p className="text-xs text-muted-foreground mt-1">Sessões únicas</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-green-500" />
                      Última Conversa
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm font-medium">{formatDate(stats.ultimaInteracao)}</p>
                    <p className="text-xs text-muted-foreground mt-1">Última interação</p>
                  </CardContent>
                </Card>

                {/* Consumo Summary */}
                <Card className="col-span-2 bg-muted/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Eye className="w-4 h-4 text-primary" />
                      Resumo do Consumo
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Saldo Atual</p>
                        <p className={`text-xl font-bold ${percentage < 20 ? 'text-red-500' : percentage < 50 ? 'text-amber-500' : 'text-primary'}`}>
                          {saldoAtual.toLocaleString()} BBs
                        </p>
                      </div>
                      <ArrowRight className="w-5 h-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Consumido (Total)</p>
                        <p className="text-xl font-bold text-amber-500">{consumidoTotal.toFixed(2)} BBs</p>
                      </div>
                      <ArrowRight className="w-5 h-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Progresso</p>
                        <p className={`text-xl font-bold ${percentage < 20 ? 'text-red-500' : percentage < 50 ? 'text-amber-500' : 'text-green-500'}`}>
                          {percentage}%
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <div className="col-span-2">
                  <Button onClick={fetchAllData} variant="outline" disabled={loading} size="sm">
                    <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                    Atualizar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <CalendarDays className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="font-medium">Nenhuma estatística encontrada</p>
                <p className="text-sm">Não há dados para o período selecionado</p>
              </div>
            )}
          </TabsContent>

          {/* Conversations Tab */}
          <TabsContent value="conversations" className="flex-1 flex flex-col min-h-0 mt-4 overflow-hidden">
            {/* Topic Filter Alert */}
            {topicFilter && (
              <Alert className="border-primary/50 bg-primary/10 flex-shrink-0 mb-3">
                <Tag className="h-4 w-4 text-primary" />
                <AlertDescription className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="truncate">
                      Filtrando por tema: <strong>"{topicFilter}"</strong>
                    </span>
                    {loadingTopicFilter && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        carregando…
                      </span>
                    )}
                    {!loadingTopicFilter && topicSessionIds && topicSessionIds.length > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        {topicSessionIds.length} conversas
                      </Badge>
                    )}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearTopicFilter}
                    className="h-6 px-2"
                  >
                    <X className="h-3 w-3 mr-1" />
                    Limpar
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {/* Search Bar + Refresh + Period Summary */}
            <div className="flex flex-col gap-3 mb-3 flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar nas conversas..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                  {searchTerm && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6"
                      onClick={() => setSearchTerm('')}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={fetchAllData}
                  disabled={loading}
                >
                  <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
                  Atualizar
                </Button>
              </div>
              
              {/* Period Summary Controls */}
              <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                <span className="text-sm font-medium">Resumir período:</span>
                <Select value={selectedPeriod} onValueChange={(v) => setSelectedPeriod(v as any)}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">Hoje</SelectItem>
                    <SelectItem value="week">Semana</SelectItem>
                    <SelectItem value="month">Mês</SelectItem>
                  </SelectContent>
                </Select>
                <Button 
                  size="sm" 
                  onClick={() => generatePeriodSummary(false)}
                  disabled={loadingPeriodSummary}
                >
                  {loadingPeriodSummary ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Bot className="h-4 w-4 mr-2" />
                  )}
                  Resumir
                </Button>
                <div className="ml-auto flex items-center gap-2">
                  <Badge variant="outline" className="whitespace-nowrap">
                    {filteredSessions.length} conversas
                  </Badge>
                  {unreadCount > 0 && (
                    <Badge variant="default" className="bg-primary whitespace-nowrap">
                      {unreadCount} não lidas
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Conversations List - with proper scroll */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-1">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : filteredSessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <MessageSquare className="h-16 w-16 mb-4 opacity-30" />
                  <p className="text-lg font-medium">Nenhuma conversa encontrada</p>
                  <p className="text-sm">As mensagens aparecerão aqui quando o chatbot for usado.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredSessions.map((session) => (
                    <Card 
                      key={session.sessao_id}
                      className={`cursor-pointer transition-all hover:shadow-md hover:border-primary/50 ${
                        !session.is_read ? 'border-l-4 border-l-primary bg-primary/5' : ''
                      }`}
                      onClick={() => openConversation(session)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            {/* Header */}
                            <div className="flex items-center gap-2 mb-2">
                              {!session.is_read ? (
                                <Circle className="h-3 w-3 fill-primary text-primary flex-shrink-0" />
                              ) : (
                                <CheckCheck className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                              )}
                              <Badge variant="outline" className="text-xs">
                                {session.modo}
                              </Badge>
                              <span className="text-xs text-muted-foreground font-mono">
                                ID: {session.sessao_id.slice(0, 12)}...
                              </span>
                            </div>

                            {/* Date */}
                            <div className="flex items-center gap-2 text-sm mb-2">
                              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="font-medium">
                                {format(new Date(session.first_message), "dd/MM/yyyy 'às' HH:mm:ss", { locale: pt })}
                              </span>
                              <span className="text-muted-foreground">•</span>
                              <span className="text-muted-foreground text-xs">
                                {formatDistanceToNow(new Date(session.last_message), { addSuffix: true, locale: pt })}
                              </span>
                            </div>

                            {/* Preview */}
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {session.messages[0]?.mensagem || 'Sem conteúdo'}
                            </p>

                            {/* Meta */}
                            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <MessageSquare className="h-3 w-3" />
                                {session.messages.length} mensagens
                              </span>
                              <span className="flex items-center gap-1">
                                <Coins className="h-3 w-3 text-primary" />
                                <span className="text-primary font-medium">
                                  -{session.total_bbs.toFixed(2)} BBs
                                </span>
                              </span>
                            </div>
                          </div>

                          <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Analysis Tab - Topics & Monthly Summaries */}
          <TabsContent value="analysis" className="flex-1 overflow-auto mt-4">
            <ScrollArea className="h-full">
              <div className="space-y-6 pr-2">
                {/* Topics Section - Auto generates and shows messages by topic */}
                <TopicsSection 
                  chatbotId={chatbot.id}
                  chatbotName={chatbot.nome}
                  onTopicClick={handleTopicClick}
                  autoGenerate={true}
                />

                {/* Monthly Summaries Section - Auto generates previous month */}
                <MonthlySummarySection 
                  chatbotId={chatbot.id}
                  chatbotName={chatbot.nome}
                  autoGeneratePreviousMonth={true}
                />
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        {/* Period Summary Modal */}
        <Dialog open={periodSummaryOpen} onOpenChange={setPeriodSummaryOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col overflow-hidden">
            <DialogHeader className="flex-shrink-0">
              <DialogTitle className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-primary" />
                Resumo do {selectedPeriod === 'day' ? 'Dia' : selectedPeriod === 'week' ? 'Semana' : 'Mês'}
              </DialogTitle>
            </DialogHeader>
            
            {loadingPeriodSummary && (
              <div className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  <span className="text-sm font-medium">Gerando resumo com IA...</span>
                  <span className="text-sm text-muted-foreground ml-auto">{Math.round(periodProgress)}%</span>
                </div>
                <Progress value={periodProgress} className="h-2" />
              </div>
            )}
            
            {!loadingPeriodSummary && periodSummaryText && (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="flex items-center justify-between mb-3 flex-shrink-0">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setPeriodSummaryMinimized(!periodSummaryMinimized)}
                  >
                    {periodSummaryMinimized ? (
                      <><Maximize2 className="h-4 w-4 mr-1" /> Expandir</>
                    ) : (
                      <><Minimize2 className="h-4 w-4 mr-1" /> Minimizar</>
                    )}
                  </Button>
                  <Button variant="outline" size="sm" onClick={downloadPeriodSummary}>
                    <Download className="h-4 w-4 mr-1" />
                    Baixar Resumo
                  </Button>
                </div>
                <div className={`flex-1 overflow-y-auto bg-muted/30 rounded-lg p-4 ${periodSummaryMinimized ? 'max-h-24' : ''}`}>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{periodSummaryText}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Conversation Detail Modal */}
        <Dialog open={conversationModalOpen} onOpenChange={(open) => {
          if (!open && !loadingSummary) {
            setConversationModalOpen(false);
            setSummaryText('');
          }
        }}>
          <DialogContent className="max-w-3xl h-[85vh] flex flex-col overflow-hidden">
            <DialogHeader className="flex-shrink-0 border-b pb-4">
              <DialogTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => {
                      if (!loadingSummary) {
                        setConversationModalOpen(false);
                        setSummaryText('');
                      }
                    }}
                    disabled={loadingSummary}
                    className="h-8 w-8"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  <Bot className="h-5 w-5 text-primary" />
                  <span>{chatbot?.nome || 'Conversa'}</span>
                </div>
                {selectedSession && (
                  <div className="flex items-center gap-2 text-sm font-normal">
                    <Badge variant="outline">{selectedSession.modo}</Badge>
                    <Badge variant="secondary" className="font-mono text-xs">
                      {selectedSession.sessao_id.slice(0, 16)}...
                    </Badge>
                  </div>
                )}
              </DialogTitle>
              
              {selectedSession && (
                <div className="flex items-center justify-between text-sm text-muted-foreground mt-2 flex-wrap gap-2">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      {format(new Date(selectedSession.first_message), "dd/MM/yyyy 'às' HH:mm:ss", { locale: pt })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Coins className="h-4 w-4 text-primary" />
                      <span className="text-primary font-semibold">
                        {selectedSession.total_bbs.toFixed(2)} BBs
                      </span>
                    </span>
                  </div>
                  <div className="flex gap-2 items-center">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={generateConversationSummary}
                      disabled={loadingSummary}
                    >
                      {loadingSummary ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Bot className="h-4 w-4 mr-2" />
                      )}
                      Resumir
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={exportConversation}
                      disabled={loadingSummary}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Baixar Conversa
                    </Button>
                  </div>
                </div>
              )}
            </DialogHeader>

            {/* Loading Progress */}
            {loadingSummary && (
              <div className="flex-shrink-0 p-4 bg-primary/5 border-b">
                <div className="flex items-center gap-3 mb-2">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  <span className="text-sm font-medium">Gerando resumo com IA...</span>
                  <span className="text-sm text-muted-foreground ml-auto">{Math.round(summaryProgress)}%</span>
                </div>
                <Progress value={summaryProgress} className="h-2" />
              </div>
            )}

            {/* AI Summary - with scroll and minimize */}
            {summaryText && !loadingSummary && (
              <div className={`flex-shrink-0 border-b transition-all ${summaryMinimized ? 'max-h-16' : 'max-h-[250px]'}`}>
                <div className="p-4 bg-primary/5">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Bot className="h-4 w-4 text-primary" />
                      <span className="font-medium text-sm">Resumo da Conversa</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => setSummaryMinimized(!summaryMinimized)}
                      >
                        {summaryMinimized ? (
                          <><Maximize2 className="h-4 w-4 mr-1" /> Expandir</>
                        ) : (
                          <><Minimize2 className="h-4 w-4 mr-1" /> Minimizar</>
                        )}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={downloadSummary}>
                        <Download className="h-4 w-4 mr-1" />
                        Baixar
                      </Button>
                    </div>
                  </div>
                  {!summaryMinimized && (
                    <div className="max-h-[180px] overflow-y-auto">
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{summaryText}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Messages - with proper scroll */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              <div className="space-y-4 p-4">
                {selectedSession?.messages.map((log, index) => (
                  <div key={log.id} className="space-y-3">
                    {/* Timestamp */}
                    <div className="flex items-center justify-center">
                      <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                        {format(new Date(log.criado_em), "dd/MM/yyyy 'às' HH:mm:ss", { locale: pt })}
                      </span>
                    </div>

                    {/* User Message */}
                    <div className="flex justify-end items-start gap-2">
                      <div className="max-w-[75%] bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-3">
                        <p className="text-sm">{log.mensagem}</p>
                      </div>
                      <div className="flex flex-col items-center gap-1 flex-shrink-0">
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                          <User className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <span className="text-[10px] text-muted-foreground">Usuário</span>
                      </div>
                    </div>

                    {/* Bot Response */}
                    {log.resposta && (
                      <div className="flex justify-start items-start gap-2">
                        <div className="flex flex-col items-center gap-1 flex-shrink-0">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <Bot className="h-4 w-4 text-primary" />
                          </div>
                          <span className="text-[10px] text-muted-foreground">{chatbot?.nome?.split(' ')[0] || 'Bot'}</span>
                        </div>
                        <div className="max-w-[75%] bg-muted rounded-2xl rounded-tl-sm px-4 py-3">
                          <div 
                            className="text-sm prose prose-sm max-w-none dark:prose-invert"
                            dangerouslySetInnerHTML={{
                              __html: DOMPurify.sanitize(stripHtml(log.resposta))
                            }}
                          />
                          <div className="flex items-center justify-end gap-1 mt-2 text-xs text-muted-foreground">
                            <Coins className="h-3 w-3" />
                            <span>-{log.bb_consumido.toFixed(2)} BBs</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {index < selectedSession.messages.length - 1 && (
                      <Separator className="my-2" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* No Data Dialog - Confirm resume with available data */}
        <Dialog open={noDataDialogOpen} onOpenChange={setNoDataDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Sem conversas no período
              </DialogTitle>
              <DialogDescription className="pt-2">
                Não há conversas no período selecionado ({selectedPeriod === 'day' ? 'hoje' : selectedPeriod === 'week' ? 'esta semana' : 'este mês'}).
              </DialogDescription>
            </DialogHeader>
            
            {availableDateRange && (
              <div className="space-y-4">
                <Alert>
                  <Calendar className="h-4 w-4" />
                  <AlertDescription>
                    <span className="font-medium">Dados disponíveis:</span>{' '}
                    {format(availableDateRange.oldest, 'dd/MM/yyyy', { locale: pt })} até{' '}
                    {format(availableDateRange.newest, 'dd/MM/yyyy', { locale: pt })}
                    <br />
                    <span className="text-muted-foreground">
                      Total de {conversationSessions.length} conversa{conversationSessions.length !== 1 ? 's' : ''} disponível{conversationSessions.length !== 1 ? 'is' : ''}
                    </span>
                  </AlertDescription>
                </Alert>
                
                <p className="text-sm text-muted-foreground">
                  Deseja resumir todas as conversas disponíveis neste período?
                </p>
                
                <div className="flex justify-end gap-2">
                  <Button 
                    variant="outline" 
                    onClick={() => setNoDataDialogOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button 
                    onClick={() => generatePeriodSummary(true)}
                    className="gap-2"
                  >
                    <Bot className="h-4 w-4" />
                    Sim, resumir
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
