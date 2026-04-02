import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  MessageSquare, 
  RefreshCw, 
  Eye, 
  BarChart3, 
  Bot, 
  FileText, 
  Clock, 
  AlertTriangle,
  Coins,
  ChevronRight,
  Search,
  Download,
  X,
  CheckCheck,
  Circle,
  User
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
import { pt } from "date-fns/locale";
import { ScrollArea } from "@/components/ui/scroll-area";
import DOMPurify from 'dompurify';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { downloadConversationPDF, downloadSummaryPDF } from "@/utils/pdf";
import N8nLogs from "./N8nLogs";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface EnhancedChatbotLogsProps {
  isOpen: boolean;
  onClose: () => void;
  chatbot?: {
    id: string;
    nome: string;
    n8n_endpoint_url?: string;
  };
}

interface ConversationSession {
  sessao_id: string;
  messages: any[];
  dominio: string;
  origem: string;
  modo: string;
  first_message: string;
  last_message: string;
  total_bbs: number;
  is_read: boolean;
}

export default function EnhancedChatbotLogs({ isOpen, onClose, chatbot }: EnhancedChatbotLogsProps) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Selected conversation
  const [selectedSession, setSelectedSession] = useState<ConversationSession | null>(null);
  const [conversationModalOpen, setConversationModalOpen] = useState(false);
  
  // Summary state
  const [summaryText, setSummaryText] = useState<string>('');
  const [loadingSummary, setLoadingSummary] = useState(false);
  
  // Read sessions tracking (stored in localStorage)
  const [readSessions, setReadSessions] = useState<Set<string>>(new Set());
  
  const chatbotId = chatbot?.id;

  // Load read sessions from localStorage
  useEffect(() => {
    if (chatbotId) {
      const stored = localStorage.getItem(`read-sessions-${chatbotId}`);
      if (stored) {
        setReadSessions(new Set(JSON.parse(stored)));
      }
    }
  }, [chatbotId]);

  // Save read sessions to localStorage
  const markSessionAsRead = (sessionId: string) => {
    const newReadSessions = new Set(readSessions);
    newReadSessions.add(sessionId);
    setReadSessions(newReadSessions);
    if (chatbotId) {
      localStorage.setItem(`read-sessions-${chatbotId}`, JSON.stringify([...newReadSessions]));
    }
  };

  useEffect(() => {
    if (isOpen && chatbotId) {
      fetchLogs();
    }
  }, [isOpen, chatbotId]);

  // Real-time updates
  useEffect(() => {
    if (!isOpen || !chatbotId) return;
    
    const channel = supabase
      .channel('chatbot-logs-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'logs_chatbot',
          filter: `chatbot_id=eq.${chatbotId}`
        },
        (payload) => {
          console.log('Nova interação:', payload);
          setLogs(prev => [payload.new, ...prev]);
          toast.info('Nova mensagem recebida', { duration: 2000 });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isOpen, chatbotId]);

  const fetchLogs = async () => {
    if (!chatbotId) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('logs_chatbot')
        .select('*')
        .eq('chatbot_id', chatbotId)
        .order('criado_em', { ascending: false })
        .limit(1000);

      if (error) throw error;
      
      setLogs(data || []);
    } catch (error) {
      console.error('Erro ao buscar logs:', error);
      toast.error('Erro ao carregar logs do chatbot');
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
          dominio: log.dominio || 'app-interno',
          origem: log.origem || 'app',
          modo: log.modo || 'conversa',
          first_message: log.criado_em,
          last_message: log.criado_em,
          total_bbs: 0,
          is_read: readSessions.has(sessionId)
        };
      }
      
      sessions[sessionId].messages.push(log);
      sessions[sessionId].total_bbs += log.bb_consumido || 0.1;
      
      // Update first/last message times
      if (new Date(log.criado_em) < new Date(sessions[sessionId].first_message)) {
        sessions[sessionId].first_message = log.criado_em;
      }
      if (new Date(log.criado_em) > new Date(sessions[sessionId].last_message)) {
        sessions[sessionId].last_message = log.criado_em;
      }
    });
    
    // Sort messages within each session by time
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

  // Filter sessions by search term
  const filteredSessions = useMemo(() => {
    if (!searchTerm.trim()) return conversationSessions;
    
    const term = searchTerm.toLowerCase();
    return conversationSessions.filter(session => 
      session.messages.some(msg => 
        msg.mensagem?.toLowerCase().includes(term) ||
        msg.resposta?.toLowerCase().includes(term)
      ) ||
      session.sessao_id.toLowerCase().includes(term)
    );
  }, [conversationSessions, searchTerm]);

  // Calculate total BBs
  const totalBBs = useMemo(() => {
    return logs.reduce((sum, log) => sum + (log.bb_consumido || 0.1), 0);
  }, [logs]);

  // Open conversation detail
  const openConversation = (session: ConversationSession) => {
    setSelectedSession(session);
    setConversationModalOpen(true);
    markSessionAsRead(session.sessao_id);
    setSummaryText('');
  };

  // Generate summary for selected conversation
  const generateConversationSummary = async () => {
    if (!selectedSession || !chatbotId) return;

    setLoadingSummary(true);
    try {
      const firstMsg = selectedSession.first_message;
      const lastMsg = selectedSession.last_message;

      const { data, error } = await supabase.functions.invoke('summarize-logs', {
        body: {
          chatbotId,
          startDate: firstMsg,
          endDate: lastMsg,
          filterType: 'session',
          sessionId: selectedSession.sessao_id,
        },
      });

      if (error) throw error;
      setSummaryText(data?.summary || 'Não foi possível gerar o resumo.');
    } catch (error) {
      console.error('Erro ao gerar resumo:', error);
      toast.error('Erro ao gerar resumo com IA');
      setSummaryText('Erro ao gerar resumo. Tente novamente.');
    } finally {
      setLoadingSummary(false);
    }
  };

  // Export conversation as PDF
  const exportConversationPDF = () => {
    if (!selectedSession) return;

    downloadConversationPDF(chatbot?.nome || 'Chatbot', selectedSession.first_message, [selectedSession]);
    toast.success('PDF exportado com sucesso!');
  };

  if (!isOpen || !chatbot) return null;

  const unreadCount = filteredSessions.filter(s => !s.is_read).length;

  return (
    <Dialog open={isOpen && !!chatbot} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            Mensagens: {chatbot?.nome}
          </DialogTitle>
        </DialogHeader>

        {/* Expiration Warning */}
        <Alert className="border-amber-500/50 bg-amber-500/10 flex-shrink-0">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertDescription className="text-amber-600 dark:text-amber-400 text-sm">
            As mensagens são eliminadas automaticamente após 31 dias.
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="conversations" className="flex-1 flex flex-col min-h-0">
          <TabsList className={`grid w-full flex-shrink-0 ${chatbot?.n8n_endpoint_url ? 'grid-cols-3' : 'grid-cols-2'}`}>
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
            {chatbot?.n8n_endpoint_url && (
              <TabsTrigger value="n8n">Logs do n8n</TabsTrigger>
            )}
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="flex-1 overflow-hidden">
            <ScrollArea className="h-full">
              <div className="space-y-4 p-2">
                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-primary/20 rounded-xl">
                          <Coins className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Total Consumido</p>
                          <p className="text-2xl font-bold text-primary">{totalBBs.toFixed(2)} BBs</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-muted rounded-xl">
                          <MessageSquare className="h-6 w-6 text-foreground" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Total Mensagens</p>
                          <p className="text-2xl font-bold">{logs.length}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-muted rounded-xl">
                          <Clock className="h-6 w-6 text-foreground" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Conversas</p>
                          <p className="text-2xl font-bold">{conversationSessions.length}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="flex gap-2">
                  <Button onClick={fetchLogs} variant="outline" disabled={loading} size="sm">
                    <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                    Atualizar
                  </Button>
                </div>
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Conversations Tab */}
          <TabsContent value="conversations" className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Search Bar */}
            <div className="flex items-center gap-2 p-2 flex-shrink-0">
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
              <Badge variant="outline" className="whitespace-nowrap">
                {filteredSessions.length} conversas
              </Badge>
              {unreadCount > 0 && (
                <Badge variant="default" className="bg-primary whitespace-nowrap">
                  {unreadCount} não lidas
                </Badge>
              )}
            </div>

            {/* Conversations List */}
            <ScrollArea className="flex-1 min-h-0">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <RefreshCw className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : filteredSessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <MessageSquare className="h-16 w-16 mb-4 opacity-30" />
                  <p className="text-lg font-medium">Nenhuma conversa encontrada</p>
                  <p className="text-sm">As mensagens aparecerão aqui quando o chatbot for usado.</p>
                </div>
              ) : (
                <div className="space-y-2 p-2">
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
                            {/* Header Row */}
                            <div className="flex items-center gap-2 mb-2">
                              {!session.is_read ? (
                                <Circle className="h-3 w-3 fill-primary text-primary flex-shrink-0" />
                              ) : (
                                <CheckCheck className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                              )}
                              <Badge variant="outline" className="text-xs">
                                {session.modo}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                ID: {session.sessao_id.slice(0, 12)}...
                              </span>
                            </div>

                            {/* Date and Time */}
                            <div className="flex items-center gap-2 text-sm mb-2">
                              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="font-medium">
                                {format(new Date(session.first_message), "dd/MM/yyyy 'às' HH:mm", { locale: pt })}
                              </span>
                              <span className="text-muted-foreground">•</span>
                              <span className="text-muted-foreground text-xs">
                                {formatDistanceToNow(new Date(session.last_message), { addSuffix: true, locale: pt })}
                              </span>
                            </div>

                            {/* Preview of first message */}
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {session.messages[0]?.mensagem || 'Sem conteúdo'}
                            </p>

                            {/* Meta info */}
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
            </ScrollArea>
          </TabsContent>

          {chatbot?.n8n_endpoint_url && (
            <TabsContent value="n8n" className="flex-1 overflow-hidden">
              <N8nLogs 
                chatbotId={chatbot.id} 
                chatbotName={chatbot.nome}
              />
            </TabsContent>
          )}
        </Tabs>

        {/* Conversation Detail Modal */}
        <Dialog open={conversationModalOpen} onOpenChange={setConversationModalOpen}>
          <DialogContent className="max-w-3xl h-[85vh] flex flex-col overflow-hidden">
            <DialogHeader className="flex-shrink-0 border-b pb-4">
              <DialogTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  <span>Conversa</span>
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
                <div className="flex items-center justify-between text-sm text-muted-foreground mt-2">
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
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={generateConversationSummary}
                      disabled={loadingSummary}
                    >
                      {loadingSummary ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Bot className="h-4 w-4 mr-2" />
                      )}
                      Resumir Conversa
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={exportConversationPDF}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      PDF
                    </Button>
                  </div>
                </div>
              )}
            </DialogHeader>

            {/* AI Summary Section */}
            {summaryText && (
              <div className="flex-shrink-0 p-4 bg-primary/5 border-b">
                <div className="flex items-center gap-2 mb-2">
                  <Bot className="h-4 w-4 text-primary" />
                  <span className="font-medium text-sm">Resumo da Conversa</span>
                </div>
                <div 
                  className="prose prose-sm max-w-none dark:prose-invert"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(
                      summaryText
                        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                        .replace(/\*(.*?)\*/g, '<em>$1</em>')
                        .replace(/\n/g, '<br>')
                    )
                  }}
                />
              </div>
            )}

            {/* Messages */}
            <ScrollArea className="flex-1 min-h-0">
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
                    <div className="flex justify-end items-end gap-2">
                      <div className="max-w-[75%] bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-3">
                        <p className="text-sm">{log.mensagem}</p>
                      </div>
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                        <User className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>

                    {/* Bot Response */}
                    {log.resposta && (
                      <div className="flex justify-start items-end gap-2">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <Bot className="h-4 w-4 text-primary" />
                        </div>
                        <div className="max-w-[75%] bg-muted rounded-2xl rounded-tl-sm px-4 py-3">
                          <div 
                            className="text-sm prose prose-sm max-w-none dark:prose-invert"
                            dangerouslySetInnerHTML={{
                              __html: DOMPurify.sanitize(
                                log.resposta
                                  .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                                  .replace(/\*(.*?)\*/g, '<em>$1</em>')
                                  .replace(/\n/g, '<br>')
                              )
                            }}
                          />
                          <div className="flex items-center justify-end gap-1 mt-2 text-xs text-muted-foreground">
                            <Coins className="h-3 w-3" />
                            <span>-{(log.bb_consumido || 0.1).toFixed(2)} BBs</span>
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
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
