import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Bot, MessageSquare, Eye, Settings, BarChart } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

interface UserChatbotsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: {
    id: string;
    nome: string;
    email: string;
  };
}

interface UserChatbot {
  id: string;
  nome: string;
  icone_url?: string;
  categoria?: { nome: string };
  usuario_id?: string;
  criado_em: string;
  logs_count?: number;
  total_conversas?: number;
  ultima_atividade?: string;
}

export default function UserChatbotsModal({ isOpen, onClose, user }: UserChatbotsModalProps) {
  const { toast } = useToast();
  const [chatbots, setChatbots] = useState<UserChatbot[]>([]);
  const [permissoes, setPermissoes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && user) {
      fetchUserChatbots();
    }
  }, [isOpen, user]);

  const fetchUserChatbots = async () => {
    try {
      setLoading(true);

      // Buscar chatbots próprios do usuário
      const { data: ownChatbots, error: ownError } = await supabase
        .from('chatbots')
        .select(`
          *,
          categoria:categorias(nome)
        `)
        .eq('usuario_id', user.id);

      if (ownError) throw ownError;

      // Buscar chatbots com permissões
      const { data: permissionsChatbots, error: permissionsError } = await supabase
        .from('chatbot_permissoes')
        .select(`
          *,
          chatbot:chatbots(
            *,
            categoria:categorias(nome)
          )
        `)
        .eq('usuario_id', user.id);

      if (permissionsError) throw permissionsError;

      // Combinar resultados
      const allChatbots = [
        ...(ownChatbots || []),
        ...(permissionsChatbots || []).map(p => p.chatbot)
      ];

      // Buscar estatísticas de logs para cada chatbot
      const chatbotsWithStats = await Promise.all(
        allChatbots.map(async (chatbot) => {
          const { data: logs, error: logsError } = await supabase
            .from('logs_chatbot')
            .select('id, criado_em')
            .eq('chatbot_id', chatbot.id)
            .eq('usuario_id', user.id);

          if (logsError) {
            console.error('Error fetching logs:', logsError);
          }

          return {
            ...chatbot,
            logs_count: logs?.length || 0,
            total_conversas: logs?.length || 0,
            ultima_atividade: logs && logs.length > 0 
              ? new Date(Math.max(...logs.map(l => new Date(l.criado_em).getTime()))).toISOString()
              : null
          };
        })
      );

      setChatbots(chatbotsWithStats);
      setPermissoes(permissionsChatbots || []);

    } catch (error: any) {
      console.error('Error fetching user chatbots:', error);
      toast({
        title: "Erro",
        description: "Erro ao carregar chatbots do usuário",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getChatbotInitial = (nome: string) => {
    return nome.charAt(0).toUpperCase();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  // Calcular estatísticas totais
  const totalChatbotsOwned = chatbots.filter(c => c.usuario_id === user.id).length;
  const totalChatbotsAccess = chatbots.filter(c => c.usuario_id !== user.id).length;
  const totalConversas = chatbots.reduce((acc, c) => acc + (c.total_conversas || 0), 0);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" />
            Chatbots de {user.nome}
          </DialogTitle>
          <DialogDescription>
            Estatísticas e chatbots associados a este usuário
          </DialogDescription>
        </DialogHeader>

        {/* Estatísticas Resumidas */}
        <div className="grid grid-cols-3 gap-4 py-4 border-b">
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">{totalChatbotsOwned}</div>
            <div className="text-xs text-muted-foreground">Chatbots Criados</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-yellow-500">{totalChatbotsAccess}</div>
            <div className="text-xs text-muted-foreground">Com Acesso</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-500">{totalConversas}</div>
            <div className="text-xs text-muted-foreground">Total Conversas</div>
          </div>
        </div>

        <ScrollArea className="flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <p className="text-muted-foreground">Carregando chatbots...</p>
            </div>
          ) : chatbots.length === 0 ? (
            <div className="text-center py-12">
              <Bot className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Nenhum chatbot encontrado</h3>
              <p className="text-muted-foreground">
                Este usuário ainda não possui chatbots associados
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {chatbots.map((chatbot) => {
                const isOwner = chatbot.usuario_id === user.id;
                const permission = permissoes.find(p => p.chatbot_id === chatbot.id);

                return (
                  <div
                    key={chatbot.id}
                    className="glass-card p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <Avatar className="w-10 h-10">
                          <AvatarImage src={chatbot.icone_url} alt={chatbot.nome} />
                          <AvatarFallback className="bg-primary text-primary-foreground">
                            {getChatbotInitial(chatbot.nome)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <h3 className="font-medium">{chatbot.nome}</h3>
                          <Badge variant={isOwner ? 'default' : 'secondary'}>
                            {isOwner ? 'Proprietário' : 'Acesso'}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 text-sm">
                      {chatbot.categoria && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Categoria:</span>
                          <Badge variant="outline">{chatbot.categoria.nome}</Badge>
                        </div>
                      )}

                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Total de conversas:</span>
                        <div className="flex items-center gap-1">
                          <MessageSquare className="w-3 h-3" />
                          <span>{chatbot.total_conversas || 0}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Criado em:</span>
                        <span>{formatDate(chatbot.criado_em)}</span>
                      </div>

                      {chatbot.ultima_atividade && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Última atividade:</span>
                          <span>{formatDate(chatbot.ultima_atividade)}</span>
                        </div>
                      )}
                    </div>

                    {!isOwner && permission && (
                      <div className="pt-2 border-t">
                        <p className="text-xs text-muted-foreground mb-2">Permissões:</p>
                        <div className="flex flex-wrap gap-1">
                          {permission.pode_editar && (
                            <Badge variant="secondary" className="text-xs">
                              <Settings className="w-2 h-2 mr-1" />
                              Editar
                            </Badge>
                          )}
                          {permission.pode_ver_logs && (
                            <Badge variant="secondary" className="text-xs">
                              <BarChart className="w-2 h-2 mr-1" />
                              Ver Logs
                            </Badge>
                          )}
                          {permission.pode_copiar_embed && (
                            <Badge variant="secondary" className="text-xs">
                              <Eye className="w-2 h-2 mr-1" />
                              Embed
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2 pt-2">
                      <Button size="sm" variant="outline" className="flex-1">
                        <Eye className="w-3 h-3 mr-1" />
                        Ver Logs
                      </Button>
                      {(isOwner || permission?.pode_editar) && (
                        <Button size="sm" variant="outline" className="flex-1">
                          <Settings className="w-3 h-3 mr-1" />
                          Configurar
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>

        <div className="flex justify-end pt-4 border-t">
          <Button onClick={onClose}>Fechar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}