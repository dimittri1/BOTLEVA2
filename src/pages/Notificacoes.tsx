import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Bell, Plus, Send, AlertCircle, Info, CheckCircle, X } from 'lucide-react';

interface Notificacao {
  id: string;
  titulo: string;
  conteudo: string;
  criado_em: string;
  enviado_por: string;
  enviado_para: string[] | null;
}

export default function Notificacoes() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [conteudo, setConteudo] = useState('');

  useEffect(() => {
    fetchNotificacoes();
  }, []);

  const fetchNotificacoes = async () => {
    try {
      const { data, error } = await supabase
        .from('notificacoes')
        .select('*')
        .order('criado_em', { ascending: false });

      if (error) throw error;
      setNotificacoes(data || []);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      toast({
        title: "Erro",
        description: "Erro ao carregar notificações",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNotification = async () => {
    if (!titulo.trim() || !conteudo.trim()) {
      toast({
        title: "Erro",
        description: "Título e conteúdo são obrigatórios",
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('notificacoes')
        .insert([{
          titulo: titulo.trim(),
          conteudo: conteudo.trim(),
          enviado_por: user?.id,
          enviado_para: null // Para todos
        }]);

      if (error) throw error;

      toast({
        title: "Sucesso",
        description: "Notificação criada com sucesso",
      });

      setTitulo('');
      setConteudo('');
      setShowCreateForm(false);
      fetchNotificacoes();
    } catch (error) {
      console.error('Error creating notification:', error);
      toast({
        title: "Erro",
        description: "Erro ao criar notificação",
        variant: "destructive",
      });
    }
  };

  const getNotificationIcon = (titulo: string) => {
    const lowerTitle = titulo.toLowerCase();
    if (lowerTitle.includes('erro') || lowerTitle.includes('problema')) {
      return <AlertCircle className="w-5 h-5 text-destructive" />;
    }
    if (lowerTitle.includes('sucesso') || lowerTitle.includes('completo')) {
      return <CheckCircle className="w-5 h-5 text-green-600" />;
    }
    return <Info className="w-5 h-5 text-blue-600" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notificações</h1>
          <p className="text-muted-foreground">
            {user?.tipo === 'admin' 
              ? 'Envie e gerencie notificações do sistema'
              : 'Suas notificações e atualizações'
            }
          </p>
        </div>
        {user?.tipo === 'admin' && (
          <Button 
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="gap-2"
          >
            <Plus className="w-4 h-4" />
            Nova Notificação
          </Button>
        )}
      </div>

      {/* Formulário de criação (apenas admin) */}
      {user?.tipo === 'admin' && showCreateForm && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="w-5 h-5" />
              Enviar Nova Notificação
            </CardTitle>
            <CardDescription>
              Esta notificação será enviada para todos os usuários
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Título</label>
              <Input
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Digite o título da notificação"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Conteúdo</label>
              <Textarea
                value={conteudo}
                onChange={(e) => setConteudo(e.target.value)}
                placeholder="Digite o conteúdo da notificação"
                rows={4}
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleCreateNotification} className="gap-2">
                <Send className="w-4 h-4" />
                Enviar Notificação
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setShowCreateForm(false)}
              >
                Cancelar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lista de notificações */}
      <div className="space-y-4">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))
        ) : notificacoes.length > 0 ? (
          notificacoes.map((notificacao) => (
            <Card key={notificacao.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  {getNotificationIcon(notificacao.titulo)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold truncate">{notificacao.titulo}</h3>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {new Date(notificacao.criado_em).toLocaleDateString()}
                        </Badge>
                        {user?.tipo === 'admin' && (
                          <Button variant="ghost" size="sm">
                            <X className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {notificacao.conteudo}
                    </p>
                    <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        {new Date(notificacao.criado_em).toLocaleString()}
                      </span>
                      {notificacao.enviado_para === null && (
                        <Badge variant="secondary" className="text-xs">
                          Para todos
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="text-center py-12">
            <Bell className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nenhuma notificação</h3>
            <p className="text-muted-foreground mb-4">
              {user?.tipo === 'admin' 
                ? 'Nenhuma notificação foi enviada ainda.'
                : 'Você não tem notificações no momento.'
              }
            </p>
            {user?.tipo === 'admin' && (
              <Button 
                onClick={() => setShowCreateForm(true)}
                className="gap-2"
              >
                <Plus className="w-4 h-4" />
                Criar primeira notificação
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}