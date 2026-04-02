import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  User, 
  Calendar,
  FileText,
  Eye,
  Plus
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from '@/components/ui/textarea';
import SolicitarModal from '@/components/Chatbots/SolicitarModal';

interface SolicitacaoChatbot {
  id: string;
  nome_chatbot: string;
  descricao_funcional: string;
  area_atuacao: string;
  estilo_visual?: string;
  preferencias_comportamento?: string;
  preferencias_integracao?: string;
  status: string;
  criado_em: string;
  atualizado_em: string;
  observacoes_admin?: string;
  usuario_id: string;
  tipo_solicitacao?: string;
  urgencia?: string;
  chatbot_id?: string;
  descricao_erro?: string;
  usuarios?: {
    nome: string;
    email: string;
  };
  chatbot?: {
    nome: string;
  };
}

export default function PedidosRecebidos() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoChatbot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSolicitacao, setSelectedSolicitacao] = useState<SolicitacaoChatbot | null>(null);
  const [observacoes, setObservacoes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [solicitarModalOpen, setSolicitarModalOpen] = useState(false);

  useEffect(() => {
    if (user) {
      fetchSolicitacoes();
      
      // Setup realtime subscription for orders - more robust
      const channel = supabase
        .channel(`pedidos-realtime-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*', // Listen to INSERT, UPDATE, DELETE
            schema: 'public',
            table: 'solicitacoes_chatbot'
          },
          (payload) => {
            console.log('[PedidosRecebidos] Realtime update:', payload.eventType, payload.new);
            
            // Update local state immediately for responsiveness
            if (payload.eventType === 'UPDATE') {
              setSolicitacoes(prev => prev.map(s => 
                s.id === (payload.new as any).id 
                  ? { ...s, ...(payload.new as any) }
                  : s
              ));
            } else if (payload.eventType === 'INSERT') {
              // Only add if it's the user's own request or user is admin
              const newRecord = payload.new as any;
              if (user.tipo === 'admin' || newRecord.usuario_id === user.id) {
                fetchSolicitacoes(false); // Refresh without showing loading
              }
            } else if (payload.eventType === 'DELETE') {
              setSolicitacoes(prev => prev.filter(s => s.id !== (payload.old as any).id));
            }
          }
        )
        .subscribe((status) => {
          console.log('[PedidosRecebidos] Realtime subscription status:', status);
        });

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user]);

  const fetchSolicitacoes = async (showLoading = true) => {
    if (!user) return;
    
    if (showLoading) setLoading(true);
    
    // Retry logic for robustness
    const tryFetch = async (retries = 3): Promise<any[]> => {
      for (let i = 0; i < retries; i++) {
        try {
          // Definir contexto RLS
          await supabase.rpc('set_current_user_id', { user_uuid: user.id });
          
          let query = supabase
            .from('solicitacoes_chatbot')
            .select(`
              *,
              usuarios!solicitacoes_chatbot_usuario_id_fkey (
                nome,
                email
              ),
              chatbot:chatbots!solicitacoes_chatbot_chatbot_id_fkey (
                nome
              )
            `);

          // Usuários normais só veem suas próprias solicitações
          if (user?.tipo === 'usuario') {
            query = query.eq('usuario_id', user.id);
          }

          const { data, error } = await query.order('criado_em', { ascending: false });

          if (error) throw error;
          return data || [];
        } catch (err) {
          console.error(`[PedidosRecebidos] Tentativa ${i+1} falhou:`, err);
          if (i < retries - 1) {
            await new Promise(r => setTimeout(r, 500));
          }
        }
      }
      return [];
    };
    
    try {
      const data = await tryFetch();
      console.log('[PedidosRecebidos] Solicitações carregadas:', data.length);
      setSolicitacoes(data as any);
    } catch (error) {
      console.error('Erro ao buscar solicitações:', error);
      toast({
        title: "Erro",
        description: "Não foi possível carregar as solicitações. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (solicitacaoId: string, novoStatus: string) => {
    if (!user) return;
    
    setActionLoading(true);
    try {
      // CRÍTICO: Definir contexto RLS antes de qualquer operação
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      
      // Atualizar status da solicitação
      const { data: updateData, error: updateError } = await supabase
        .from('solicitacoes_chatbot')
        .update({
          status: novoStatus,
          atualizado_em: new Date().toISOString(),
          respondido_por: user.id,
          observacoes_admin: observacoes || null
        })
        .eq('id', solicitacaoId)
        .select()
        .maybeSingle();

      if (updateError) {
        console.error('Erro ao atualizar solicitação:', updateError);
        throw updateError;
      }
      
      if (!updateData) {
        throw new Error('Nenhum registro foi atualizado');
      }
      
      console.log('[PedidosRecebidos] Solicitação atualizada:', updateData);

      // Buscar dados da solicitação para criar notificação
      const solicitacao = solicitacoes.find(s => s.id === solicitacaoId);
      if (solicitacao) {
        // Criar texto apropriado para cada status
        const statusTexts: Record<string, { titulo: string; descricao: string }> = {
          aprovado: { titulo: 'Solicitação Aprovada', descricao: 'aprovada' },
          rejeitado: { titulo: 'Solicitação Rejeitada', descricao: 'rejeitada' },
          em_analise: { titulo: 'Solicitação em Análise', descricao: 'colocada em análise' },
          pendente: { titulo: 'Solicitação Reaberta', descricao: 'reaberta para revisão' },
          concluido: { titulo: 'Solicitação Concluída', descricao: 'concluída' }
        };
        
        const statusInfo = statusTexts[novoStatus] || { titulo: 'Solicitação Atualizada', descricao: 'atualizada' };
        const conteudoNotificacao = `Sua solicitação "${solicitacao.nome_chatbot}" foi ${statusInfo.descricao}. ${observacoes ? `Observações: ${observacoes}` : ''}`;

        const { error: notifError } = await supabase
          .from('notificacoes')
          .insert({
            titulo: statusInfo.titulo,
            conteudo: conteudoNotificacao,
            enviado_para: [solicitacao.usuario_id],
            enviado_por: user.id
          });

        if (notifError) {
          console.error('Erro ao criar notificação:', notifError);
        }
      }

      // Atualizar lista local com dados retornados do banco
      setSolicitacoes(prev => prev.map(s => 
        s.id === solicitacaoId 
          ? { ...s, status: updateData.status, observacoes_admin: updateData.observacoes_admin }
          : s
      ));

      const statusLabel = novoStatus === 'aprovado' ? 'aprovada' : 
                          novoStatus === 'rejeitado' ? 'rejeitada' :
                          novoStatus === 'em_analise' ? 'em análise' :
                          novoStatus === 'pendente' ? 'reaberta' : 'atualizada';
      
      toast({
        title: "Sucesso",
        description: `Solicitação ${statusLabel} com sucesso`,
      });

      setObservacoes('');
      setSelectedSolicitacao(null);
    } catch (error) {
      console.error('Erro ao atualizar status:', error);
      toast({
        title: "Erro",
        description: "Não foi possível atualizar a solicitação. Verifique suas permissões.",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pendente':
        return (
          <Badge variant="outline" className="border-amber-500 bg-amber-500/10 text-amber-500">
            <Clock className="w-3 h-3 mr-1" />
            Pendente
          </Badge>
        );
      case 'em_analise':
        return (
          <Badge variant="outline" className="border-blue-500 bg-blue-500/10 text-blue-500">
            <Clock className="w-3 h-3 mr-1" />
            Em Análise
          </Badge>
        );
      case 'aprovado':
        return (
          <Badge variant="outline" className="border-green-500 bg-green-500/10 text-green-500">
            <CheckCircle className="w-3 h-3 mr-1" />
            Aprovado
          </Badge>
        );
      case 'rejeitado':
        return (
          <Badge variant="outline" className="border-red-500 bg-red-500/10 text-red-500">
            <XCircle className="w-3 h-3 mr-1" />
            Rejeitado
          </Badge>
        );
      case 'concluido':
        return (
          <Badge variant="outline" className="border-green-600 bg-green-600/10 text-green-600">
            <CheckCircle className="w-3 h-3 mr-1" />
            Concluído
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary">
            {status}
          </Badge>
        );
    }
  };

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

  const getUrgenciaBadge = (urgencia?: string) => {
    if (!urgencia || urgencia === 'normal') return null;
    
    if (urgencia === 'alta') {
      return <Badge variant="destructive" className="text-xs">Alta</Badge>;
    }
    return <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600">Baixa</Badge>;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('pt-BR');
  };

  if (loading) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardContent className="text-center py-8">
            <p className="text-muted-foreground">Carregando solicitações...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Título e descrição baseados no tipo de usuário
  const pageTitle = user?.tipo === 'admin' ? 'Pedidos Recebidos' : 'Minhas Solicitações';
  const pageDescription = user?.tipo === 'admin' 
    ? 'Gerencie as solicitações de chatbots dos usuários'
    : 'Visualize suas solicitações de chatbots e envie novas';

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{pageTitle}</h1>
          <p className="text-muted-foreground">
            {pageDescription}
          </p>
        </div>
        <div className="flex gap-2">
          {user?.tipo === 'usuario' && (
            <Button onClick={() => setSolicitarModalOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Nova Solicitação
            </Button>
          )}
          <Button onClick={() => fetchSolicitacoes()} variant="outline">
            Atualizar Lista
          </Button>
        </div>
      </div>

      {solicitacoes.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nenhuma solicitação encontrada</h3>
            <p className="text-muted-foreground">
              Não há solicitações de chatbots no momento.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {solicitacoes.map((solicitacao) => (
            <Card key={solicitacao.id} className="overflow-hidden">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div>
                      <CardTitle className="text-xl">{solicitacao.nome_chatbot}</CardTitle>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                        <div className="flex items-center gap-1">
                          <User className="w-4 h-4" />
                          {solicitacao.usuarios?.nome || 'Usuário'}
                        </div>
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {formatDate(solicitacao.criado_em)}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {getStatusBadge(solicitacao.status)}
                    {getTipoBadge(solicitacao.tipo_solicitacao)}
                    {getUrgenciaBadge(solicitacao.urgencia)}
                  </div>
                </div>
              </CardHeader>
              
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4 mb-4">
                  {/* Chatbot selecionado (se aplicável) */}
                  {solicitacao.chatbot?.nome && (
                    <div className="md:col-span-2 p-3 bg-primary/5 rounded-lg border border-primary/20">
                      <h4 className="font-semibold mb-1 text-primary">Chatbot Selecionado</h4>
                      <p className="text-sm font-medium">{solicitacao.chatbot.nome}</p>
                    </div>
                  )}
                  
                  <div>
                    <h4 className="font-semibold mb-2">Descrição Funcional</h4>
                    <p className="text-sm text-muted-foreground">
                      {solicitacao.descricao_funcional}
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Área de Atuação</h4>
                    <p className="text-sm text-muted-foreground">
                      {solicitacao.area_atuacao}
                    </p>
                  </div>
                  {solicitacao.descricao_erro && (
                    <div className="md:col-span-2">
                      <h4 className="font-semibold mb-2 text-destructive">Descrição do Erro</h4>
                      <p className="text-sm text-muted-foreground">
                        {solicitacao.descricao_erro}
                      </p>
                    </div>
                  )}
                  {solicitacao.estilo_visual && (
                    <div>
                      <h4 className="font-semibold mb-2">Estilo Visual</h4>
                      <p className="text-sm text-muted-foreground">
                        {solicitacao.estilo_visual}
                      </p>
                    </div>
                  )}
                  {solicitacao.preferencias_comportamento && (
                    <div>
                      <h4 className="font-semibold mb-2">Preferências de Comportamento</h4>
                      <p className="text-sm text-muted-foreground">
                        {solicitacao.preferencias_comportamento}
                      </p>
                    </div>
                  )}
                </div>

                {solicitacao.observacoes_admin && (
                  <div className="bg-muted p-3 rounded-lg mb-4">
                    <h4 className="font-semibold mb-2">Observações do Administrador</h4>
                    <p className="text-sm">{solicitacao.observacoes_admin}</p>
                  </div>
                )}

                <div className="flex gap-2 pt-4 border-t">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm">
                        <Eye className="w-4 h-4 mr-2" />
                        Ver Detalhes
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Detalhes da Solicitação</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        {/* Tipo de Pedido */}
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold">Tipo de Pedido:</h4>
                          {getTipoBadge(solicitacao.tipo_solicitacao)}
                          {getUrgenciaBadge(solicitacao.urgencia)}
                        </div>
                        
                        <div>
                          <h4 className="font-semibold">Solicitante</h4>
                          <p>{solicitacao.usuarios?.nome || 'Usuário'} ({solicitacao.usuarios?.email || 'Email não disponível'})</p>
                        </div>
                        
                        {/* Chatbot selecionado (quando aplicável) */}
                        {solicitacao.chatbot?.nome && (
                          <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
                            <h4 className="font-semibold text-primary mb-1">Chatbot Selecionado</h4>
                            <p className="font-medium">{solicitacao.chatbot.nome}</p>
                          </div>
                        )}
                        
                        <div>
                          <h4 className="font-semibold">Nome / Assunto</h4>
                          <p>{solicitacao.nome_chatbot}</p>
                        </div>
                        
                        <div>
                          <h4 className="font-semibold">Descrição</h4>
                          <p>{solicitacao.descricao_funcional}</p>
                        </div>
                        
                        <div>
                          <h4 className="font-semibold">Área de Atuação</h4>
                          <p>{solicitacao.area_atuacao}</p>
                        </div>
                        
                        {/* Descrição do Erro (para tipo reportar_erro) */}
                        {solicitacao.descricao_erro && (
                          <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                            <h4 className="font-semibold text-destructive mb-1">Descrição do Erro</h4>
                            <p>{solicitacao.descricao_erro}</p>
                          </div>
                        )}
                        
                        {solicitacao.estilo_visual && (
                          <div>
                            <h4 className="font-semibold">Estilo Visual</h4>
                            <p>{solicitacao.estilo_visual}</p>
                          </div>
                        )}
                        {solicitacao.preferencias_comportamento && (
                          <div>
                            <h4 className="font-semibold">Preferências de Comportamento</h4>
                            <p>{solicitacao.preferencias_comportamento}</p>
                          </div>
                        )}
                        {solicitacao.preferencias_integracao && (
                          <div>
                            <h4 className="font-semibold">Preferências de Integração</h4>
                            <p>{solicitacao.preferencias_integracao}</p>
                          </div>
                        )}
                        
                        {/* Status atual */}
                        <div className="pt-4 border-t flex items-center gap-2">
                          <h4 className="font-semibold">Status:</h4>
                          {getStatusBadge(solicitacao.status)}
                        </div>
                        
                        {solicitacao.observacoes_admin && (
                          <div className="p-3 bg-muted rounded-lg">
                            <h4 className="font-semibold mb-1">Observações do Administrador</h4>
                            <p className="text-sm">{solicitacao.observacoes_admin}</p>
                          </div>
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>

                  {/* Admin pode alterar status de qualquer pedido a qualquer momento */}
                  {user?.tipo === 'admin' && (
                    <>
                      {/* Botão Em Análise - aparece quando pendente */}
                      {solicitacao.status === 'pendente' && (
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleStatusUpdate(solicitacao.id, 'em_analise')}
                          disabled={actionLoading}
                        >
                          <Clock className="w-4 h-4 mr-2" />
                          Em Análise
                        </Button>
                      )}
                      
                      {/* Botão Aprovar - aparece quando NÃO está aprovado */}
                      {solicitacao.status !== 'aprovado' && solicitacao.status !== 'concluido' && (
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700"
                              onClick={() => setSelectedSolicitacao(solicitacao)}
                            >
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Aprovar
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Aprovar Solicitação</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                              <p>Deseja aprovar a solicitação para o chatbot "{solicitacao.nome_chatbot}"?</p>
                              <div>
                                <label className="block text-sm font-medium mb-2">
                                  Observações (opcional)
                                </label>
                                <Textarea
                                  value={observacoes}
                                  onChange={(e) => setObservacoes(e.target.value)}
                                  placeholder="Adicione observações sobre a aprovação..."
                                  rows={3}
                                />
                              </div>
                              <div className="flex gap-2 justify-end">
                                <Button 
                                  variant="outline" 
                                  onClick={() => {
                                    setSelectedSolicitacao(null);
                                    setObservacoes('');
                                  }}
                                >
                                  Cancelar
                                </Button>
                                <Button 
                                  onClick={() => handleStatusUpdate(solicitacao.id, 'aprovado')}
                                  disabled={actionLoading}
                                  className="bg-green-600 hover:bg-green-700"
                                >
                                  {actionLoading ? 'Aprovando...' : 'Aprovar'}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}

                      {/* Botão Rejeitar - aparece quando NÃO está rejeitado */}
                      {solicitacao.status !== 'rejeitado' && (
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button 
                              size="sm" 
                              variant="destructive"
                              onClick={() => setSelectedSolicitacao(solicitacao)}
                            >
                              <XCircle className="w-4 h-4 mr-2" />
                              Rejeitar
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Rejeitar Solicitação</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                              <p>Deseja rejeitar a solicitação para o chatbot "{solicitacao.nome_chatbot}"?</p>
                              <div>
                                <label className="block text-sm font-medium mb-2">
                                  Motivo da rejeição (opcional)
                                </label>
                                <Textarea
                                  value={observacoes}
                                  onChange={(e) => setObservacoes(e.target.value)}
                                  placeholder="Explique o motivo da rejeição..."
                                  rows={3}
                                />
                              </div>
                              <div className="flex gap-2 justify-end">
                                <Button 
                                  variant="outline" 
                                  onClick={() => {
                                    setSelectedSolicitacao(null);
                                    setObservacoes('');
                                  }}
                                >
                                  Cancelar
                                </Button>
                                <Button 
                                  variant="destructive"
                                  onClick={() => handleStatusUpdate(solicitacao.id, 'rejeitado')}
                                  disabled={actionLoading}
                                >
                                  {actionLoading ? 'Rejeitando...' : 'Rejeitar'}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}

                      {/* Botão Voltar para Pendente - aparece quando aprovado ou rejeitado */}
                      {(solicitacao.status === 'aprovado' || solicitacao.status === 'rejeitado') && (
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleStatusUpdate(solicitacao.id, 'pendente')}
                          disabled={actionLoading}
                        >
                          <Clock className="w-4 h-4 mr-2" />
                          Reabrir
                        </Button>
                      )}
                    </>
                  )}

                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal para criar nova solicitação (usuários) */}
      <SolicitarModal
        isOpen={solicitarModalOpen}
        onClose={() => setSolicitarModalOpen(false)}
        onSuccess={fetchSolicitacoes}
      />
    </div>
  );
}