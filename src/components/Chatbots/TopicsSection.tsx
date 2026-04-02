import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { 
  Tag, 
  RefreshCw, 
  TrendingUp, 
  MessageSquare,
  ChevronRight,
  Sparkles,
  User,
  Bot,
  Clock,
  ArrowLeft
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';

interface Topic {
  id: string;
  tema: string;
  contagem: number;
  ultima_ocorrencia: string;
}

interface MessageByTopic {
  id: string;
  mensagem: string;
  resposta: string | null;
  criado_em: string;
  sessao_id: string;
}

interface TopicsSectionProps {
  chatbotId: string;
  chatbotName?: string;
  onTopicClick?: (topic: string) => void;
  compact?: boolean;
  autoGenerate?: boolean;
}

export default function TopicsSection({ 
  chatbotId, 
  chatbotName = 'Chatbot',
  onTopicClick, 
  compact = false,
  autoGenerate = true 
}: TopicsSectionProps) {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoGenerating, setAutoGenerating] = useState(false);
  
  // Topic messages modal
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [topicMessages, setTopicMessages] = useState<MessageByTopic[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messagesModalOpen, setMessagesModalOpen] = useState(false);

  const isInvalidTopic = (tema: string): boolean => {
    const t = tema.trim().toLowerCase();
    if (!t) return true;

    // ban any technical / infra / error wording even inside phrases
    const banned = /\b(erro|fallback|endpoint|n8n|claude|gpt|lovable|supabase|api|http|https)\b/i;
    if (banned.test(t)) return true;

    // ban meta topics (not useful for end-users)
    const meta = /\b(mensagem inicial|saudaç)\b/i;
    if (meta.test(t)) return true;

    const invalidPatterns: RegExp[] = [
      /^<[^>]+>$/, // HTML tags like <ul>, </ul>
      /<[^>]+>/, // Any inline HTML
      /^#[a-f0-9]{3,6};?$/i, // Color codes
      /^style$/i,
      /^font[-_]/i,
      /^color$/i,
      /^www\./i,
      /^\d+$/,
    ];

    // single-word themes are not allowed (must be an intention/theme)
    const words = t.split(/\s+/).filter(Boolean);
    if (words.length < 2) return true;

    return invalidPatterns.some((p) => p.test(t));
  };

  const normalizeTopic = (tema: string) => tema.replace(/\s+/g, ' ').trim();

  const filterValidTopics = (data?: Topic[] | null) =>
    (data || [])
      .map((t) => ({ ...t, tema: normalizeTopic(t.tema) }))
      .filter((t) => !isInvalidTopic(t.tema));

  useEffect(() => {
    if (chatbotId) {
      fetchTopicsWithAutoGenerate();
    }
  }, [chatbotId]);

  // Fetch topics and auto-generate if empty OR only invalid topics exist
  const fetchTopicsWithAutoGenerate = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('chatbot_temas')
        .select('*')
        .eq('chatbot_id', chatbotId)
        .order('contagem', { ascending: false })
        .limit(15);

      if (error) throw error;

      const valid = filterValidTopics(data);
      const hadInvalid = (data || []).some((t) => isInvalidTopic(t.tema));

      // If invalid topics exist OR no valid topics, regenerate (force refresh to purge garbage)
      if (autoGenerate && (hadInvalid || valid.length === 0)) {
        setAutoGenerating(true);
        await generateTopicsAutomatically({ forceRefresh: hadInvalid || (data || []).length > 0 });
      } else {
        setTopics(valid);
      }
    } catch (error) {
      console.error('Erro ao buscar temas:', error);
    } finally {
      setLoading(false);
    }
  };

  // Auto-generate topics without user interaction
  const generateTopicsAutomatically = async ({
    forceRefresh,
  }: {
    forceRefresh: boolean;
  }) => {
    try {
      const { data, error } = await supabase.functions.invoke('extract-topics', {
        body: { chatbotId, forceRefresh },
      });

      if (error) throw error;

      const valid = filterValidTopics(data?.topics);
      if (valid.length > 0) {
        setTopics(valid);
      } else {
        setTopics([]);
      }
    } catch (error) {
      console.error('Erro ao gerar temas automaticamente:', error);
    } finally {
      setAutoGenerating(false);
    }
  };

  // Manual refresh
  const refreshTopics = async () => {
    try {
      setRefreshing(true);
      const { data, error } = await supabase.functions.invoke('extract-topics', {
        body: { chatbotId, forceRefresh: true },
      });

      if (error) throw error;

      const valid = filterValidTopics(data?.topics);
      setTopics(valid);

      if (valid.length > 0) {
        toast.success('Temas atualizados com sucesso!');
      } else {
        toast.error('Não foi possível extrair temas úteis ainda.');
      }
    } catch (error) {
      console.error('Erro ao atualizar temas:', error);
      toast.error('Erro ao atualizar temas');
    } finally {
      setRefreshing(false);
    }
  };

  // Fetch messages for a specific topic (semantic grouping via edge function)
  const fetchMessagesForTopic = async (topic: string) => {
    try {
      setLoadingMessages(true);
      setSelectedTopic(topic);
      setMessagesModalOpen(true);

      const { data, error } = await supabase.functions.invoke('topic-conversations', {
        body: {
          chatbotId,
          topic,
        },
      });

      if (error) throw error;

      const messages = (data?.messages || []) as MessageByTopic[];
      setTopicMessages(messages);
    } catch (error) {
      console.error('Erro ao buscar mensagens do tema:', error);
      toast.error('Erro ao buscar mensagens');
      setTopicMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Handle topic click - show messages
  const handleTopicClick = (topic: string) => {
    fetchMessagesForTopic(topic);
    onTopicClick?.(topic);
  };

  const getTopicColor = (index: number): string => {
    const colors = [
      'bg-primary/20 text-primary border-primary/30 hover:bg-primary/30',
      'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/30',
      'bg-amber-500/20 text-amber-700 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/30',
      'bg-blue-500/20 text-blue-700 dark:text-blue-400 border-blue-500/30 hover:bg-blue-500/30',
      'bg-purple-500/20 text-purple-700 dark:text-purple-400 border-purple-500/30 hover:bg-purple-500/30',
      'bg-rose-500/20 text-rose-700 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/30',
      'bg-cyan-500/20 text-cyan-700 dark:text-cyan-400 border-cyan-500/30 hover:bg-cyan-500/30',
      'bg-orange-500/20 text-orange-700 dark:text-orange-400 border-orange-500/30 hover:bg-orange-500/30',
    ];
    return colors[index % colors.length];
  };

  // Group messages by session
  const groupedMessages = topicMessages.reduce((acc, msg) => {
    const sessionId = msg.sessao_id || 'unknown';
    if (!acc[sessionId]) {
      acc[sessionId] = [];
    }
    acc[sessionId].push(msg);
    return acc;
  }, {} as Record<string, MessageByTopic[]>);

  if (loading || autoGenerating) {
    return (
      <Card className={compact ? 'border-0 shadow-none bg-transparent' : ''}>
        <CardHeader className={compact ? 'px-0 pt-0' : ''}>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Tag className="w-4 h-4 text-primary" />
            Temas Frequentes
            {autoGenerating && (
              <Badge variant="secondary" className="text-xs gap-1">
                <Sparkles className="w-3 h-3 animate-pulse" />
                Analisando...
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className={compact ? 'px-0' : ''}>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-8 w-24 rounded-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (topics.length === 0) {
    return (
      <Card className={compact ? 'border-0 shadow-none bg-transparent' : ''}>
        <CardHeader className={compact ? 'px-0 pt-0' : ''}>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Tag className="w-4 h-4 text-primary" />
            Temas Frequentes
          </CardTitle>
        </CardHeader>
        <CardContent className={compact ? 'px-0' : ''}>
          <div className="text-center py-6 text-muted-foreground">
            <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-50" />
            <p className="text-sm font-medium">Sem temas identificados ainda</p>
            <p className="text-xs mt-1">Os temas serão extraídos automaticamente após as primeiras conversas</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={refreshTopics}
              disabled={refreshing}
            >
              {refreshing ? (
                <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3 mr-1" />
              )}
              Analisar conversas agora
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className={compact ? 'border-0 shadow-none bg-transparent' : ''}>
        <CardHeader className={`${compact ? 'px-0 pt-0' : ''} pb-3`}>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Tag className="w-4 h-4 text-primary" />
              Temas Frequentes
              <Badge variant="secondary" className="text-xs">
                {topics.length} temas
              </Badge>
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={refreshTopics}
              disabled={refreshing}
              className="h-7 px-2"
              title="Atualizar temas"
            >
              {refreshing ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Clique em um tema para ver as mensagens relacionadas
          </p>
        </CardHeader>
        <CardContent className={compact ? 'px-0' : ''}>
          <div className="flex flex-wrap gap-2">
            {topics.map((topic, index) => (
              <Badge
                key={topic.id}
                variant="outline"
                className={`
                  cursor-pointer transition-all hover:scale-105 
                  ${getTopicColor(index)} 
                  flex items-center gap-1.5 py-2 px-3
                `}
                onClick={() => handleTopicClick(topic.tema)}
              >
                <TrendingUp className="w-3 h-3" />
                <span className="font-medium">{topic.tema}</span>
                <span className="text-xs opacity-70 bg-background/50 px-1.5 py-0.5 rounded-full">
                  {topic.contagem}
                </span>
                <ChevronRight className="w-3 h-3 opacity-50" />
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Messages by Topic Modal */}
      <Dialog open={messagesModalOpen} onOpenChange={setMessagesModalOpen}>
        <DialogContent className="max-w-3xl h-[85vh] flex flex-col overflow-hidden">
          <DialogHeader className="flex-shrink-0 border-b pb-4">
            <DialogTitle className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMessagesModalOpen(false)}
                className="h-8 w-8"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <Tag className="h-5 w-5 text-primary" />
              Mensagens sobre: "{selectedTopic}"
            </DialogTitle>
          </DialogHeader>

          <ScrollArea className="flex-1 min-h-0">
            {loadingMessages ? (
              <div className="flex flex-col items-center justify-center py-12">
                <RefreshCw className="w-8 h-8 animate-spin text-primary mb-3" />
                <p className="text-muted-foreground">Buscando mensagens...</p>
              </div>
            ) : topicMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <MessageSquare className="w-12 h-12 mb-4 opacity-50" />
                <p className="font-medium">Nenhuma mensagem encontrada</p>
                <p className="text-sm">Não há mensagens relacionadas a este tema</p>
              </div>
            ) : (
              <div className="space-y-6 p-4">
                {/* Stats */}
                <div className="flex items-center gap-4 p-3 bg-muted/50 rounded-lg">
                  <Badge variant="outline">
                    {topicMessages.length} mensagens
                  </Badge>
                  <Badge variant="outline">
                    {Object.keys(groupedMessages).length} conversas
                  </Badge>
                </div>

                {/* Grouped by session */}
                {Object.entries(groupedMessages).map(([sessionId, messages], groupIndex) => (
                  <Card key={sessionId} className="overflow-hidden">
                    <CardHeader className="py-3 bg-muted/30">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground font-mono">
                          Conversa #{groupIndex + 1}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {messages.length} mensagens
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 space-y-4">
                      {messages.map((msg, msgIndex) => (
                        <div key={msg.id} className="space-y-3">
                          {/* Timestamp */}
                          <div className="flex items-center justify-center">
                            <span className="text-xs text-muted-foreground flex items-center gap-1 bg-muted px-2 py-1 rounded-full">
                              <Clock className="w-3 h-3" />
                              {format(new Date(msg.criado_em), "dd/MM/yyyy 'às' HH:mm", { locale: pt })}
                            </span>
                          </div>

                          {/* User message */}
                          <div className="flex justify-end items-start gap-2">
                            <div className="max-w-[75%] bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-3">
                              <p className="text-sm">{msg.mensagem}</p>
                            </div>
                            <div className="flex flex-col items-center gap-1 flex-shrink-0">
                              <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center">
                                <User className="h-3.5 w-3.5 text-muted-foreground" />
                              </div>
                            </div>
                          </div>

                          {/* Bot response */}
                          {msg.resposta && (
                            <div className="flex justify-start items-start gap-2">
                              <div className="flex flex-col items-center gap-1 flex-shrink-0">
                                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                                  <Bot className="h-3.5 w-3.5 text-primary" />
                                </div>
                              </div>
                              <div className="max-w-[75%] bg-muted rounded-2xl rounded-tl-sm px-4 py-3">
                                <p className="text-sm">{msg.resposta}</p>
                              </div>
                            </div>
                          )}

                          {msgIndex < messages.length - 1 && (
                            <Separator className="my-2" />
                          )}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
