import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { 
  Package, 
  Plus, 
  Edit, 
  Trash2, 
  Bot, 
  Users, 
  Coins,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  X,
  Tag
} from 'lucide-react';

interface Pacote {
  id: string;
  nome: string;
  tipo: 'starter' | 'business' | 'enterprise';
  bbs_incluidos: number;
  preco_kz: number;
  custo_por_bb: number;
  ativo: boolean;
  criado_em: string;
  detalhes?: string[];
}

interface ChatbotWithPackage {
  id: string;
  nome: string;
  pacote_id: string | null;
  pacote?: { nome: string; tipo: string; bbs_incluidos: number };
  usuario?: { nome: string; email: string };
  saldo_bbs: number;
  bbs_consumidos: number;
  bloqueado: boolean;
  usuario_id: string;
}

export default function GestaoPacotes() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [pacotes, setPacotes] = useState<Pacote[]>([]);
  const [chatbots, setChatbots] = useState<ChatbotWithPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedPackages, setExpandedPackages] = useState<string[]>([]);
  
  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<Pacote | null>(null);
  const [formData, setFormData] = useState({
    nome: '',
    tipo: 'starter' as 'starter' | 'business' | 'enterprise',
    bbs_incluidos: 5000,
    preco_kz: 0,
    custo_por_bb: 0.1,
    detalhes: [] as string[]
  });
  const [newDetalhe, setNewDetalhe] = useState('');
  
  // Change package modal
  const [changePackageModalOpen, setChangePackageModalOpen] = useState(false);
  const [selectedChatbot, setSelectedChatbot] = useState<ChatbotWithPackage | null>(null);
  const [newPackageId, setNewPackageId] = useState('');
  
  // Manual recharge modal
  const [rechargeModalOpen, setRechargeModalOpen] = useState(false);
  const [rechargeChatbot, setRechargeChatbot] = useState<ChatbotWithPackage | null>(null);
  const [rechargeBBs, setRechargeBBs] = useState(0);

  useEffect(() => {
    if (user?.tipo === 'admin') {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (user?.id) {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      }

      // Fetch packages
      const { data: pacotesData, error: pacotesError } = await supabase
        .from('pacotes')
        .select('*')
        .order('tipo', { ascending: true });

      if (pacotesError) throw pacotesError;
      setPacotes(pacotesData || []);

      // Fetch chatbots with package info
      const { data: chatbotsData, error: chatbotsError } = await supabase
        .from('chatbots')
        .select(`
          id,
          nome,
          pacote_id,
          saldo_bbs,
          bbs_consumidos,
          bloqueado,
          usuario_id,
          pacote:pacotes(nome, tipo, bbs_incluidos, detalhes),
          usuario:usuarios(nome, email)
        `)
        .order('nome');

      if (chatbotsError) throw chatbotsError;
      setChatbots(chatbotsData as any[] || []);
    } catch (error: any) {
      console.error('Error fetching data:', error);
      toast({
        title: "Erro",
        description: "Erro ao carregar dados: " + error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePackage = () => {
    setEditingPackage(null);
    setFormData({
      nome: '',
      tipo: 'starter',
      bbs_incluidos: 5000,
      preco_kz: 0,
      custo_por_bb: 0.1,
      detalhes: []
    });
    setNewDetalhe('');
    setModalOpen(true);
  };

  const handleEditPackage = (pacote: Pacote) => {
    setEditingPackage(pacote);
    setFormData({
      nome: pacote.nome,
      tipo: pacote.tipo,
      bbs_incluidos: pacote.bbs_incluidos,
      preco_kz: pacote.preco_kz,
      custo_por_bb: pacote.custo_por_bb,
      detalhes: pacote.detalhes || []
    });
    setNewDetalhe('');
    setModalOpen(true);
  };

  const handleSavePackage = async () => {
    if (!user?.id) {
      toast({ title: "Erro", description: "Usuário não autenticado", variant: "destructive" });
      return;
    }

    // Validações
    if (!formData.nome.trim()) {
      toast({ title: "Erro", description: "Nome do pacote é obrigatório", variant: "destructive" });
      return;
    }
    if (formData.bbs_incluidos <= 0) {
      toast({ title: "Erro", description: "BBs incluídos deve ser maior que 0", variant: "destructive" });
      return;
    }
    if (formData.preco_kz < 0) {
      toast({ title: "Erro", description: "Preço não pode ser negativo", variant: "destructive" });
      return;
    }
    if (formData.custo_por_bb <= 0) {
      toast({ title: "Erro", description: "Custo por BB deve ser maior que 0", variant: "destructive" });
      return;
    }

    try {
      // Usar RPC segura para criar/editar pacote
      const { data, error } = await supabase.rpc('admin_upsert_pacote', {
        p_user_id: user.id,
        p_nome: formData.nome.trim(),
        p_bbs_incluidos: formData.bbs_incluidos,
        p_preco_kz: formData.preco_kz,
        p_custo_por_bb: formData.custo_por_bb,
        p_tipo: formData.tipo,
        p_pacote_id: editingPackage?.id || null,
        p_ativo: true,
        p_detalhes: formData.detalhes
      });

      if (error) {
        if (error.message.includes('not_authorized')) {
          throw new Error('Você não tem permissão para esta ação');
        }
        throw error;
      }

      toast({
        title: editingPackage ? "Pacote atualizado" : "Pacote criado",
        description: editingPackage 
          ? "O pacote foi atualizado com sucesso." 
          : "O novo pacote foi criado com sucesso.",
      });

      setModalOpen(false);
      fetchData();
    } catch (error: any) {
      console.error('Erro ao salvar pacote:', error);
      toast({
        title: "Erro",
        description: "Erro ao salvar pacote: " + error.message,
        variant: "destructive",
      });
    }
  };

  const handleDeletePackage = async (pacote: Pacote) => {
    if (!confirm(`Deseja realmente excluir o pacote "${pacote.nome}"?`)) return;

    try {
      const { error } = await supabase
        .from('pacotes')
        .update({ ativo: false })
        .eq('id', pacote.id);

      if (error) throw error;

      toast({
        title: "Pacote desativado",
        description: "O pacote foi desativado com sucesso.",
      });

      fetchData();
    } catch (error: any) {
      toast({
        title: "Erro",
        description: "Erro ao desativar pacote: " + error.message,
        variant: "destructive",
      });
    }
  };

  const handleChangePackage = (chatbot: ChatbotWithPackage) => {
    setSelectedChatbot(chatbot);
    setNewPackageId(chatbot.pacote_id || '');
    setChangePackageModalOpen(true);
  };

  const handleSavePackageChange = async () => {
    if (!selectedChatbot || !user?.id) return;

    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      
      // CRÍTICO: Buscar total de recargas existentes ANTES de alterar pacote
      // Para garantir que NUNCA perdemos recargas anteriores
      const { data: recargasData } = await supabase
        .from('historico_recargas')
        .select('bbs_adicionados')
        .eq('chatbot_id', selectedChatbot.id);
      
      const totalRecargasExistentes = (recargasData || []).reduce(
        (sum, r) => sum + (Number(r.bbs_adicionados) || 0), 0
      );
      
      const consumoAtual = Number(selectedChatbot.bbs_consumidos) || 0;
      const newPackage = pacotes.find(p => p.id === newPackageId);
      
      // CORREÇÃO CRÍTICA: Calcular novo saldo preservando recargas
      // Novo saldo = (BBs do novo pacote + recargas existentes) - consumo atual
      let novoSaldo = selectedChatbot.saldo_bbs;
      if (newPackage) {
        novoSaldo = Math.max(0, newPackage.bbs_incluidos + totalRecargasExistentes - consumoAtual);
      }
      
      const { error } = await supabase
        .from('chatbots')
        .update({
          pacote_id: newPackageId || null,
          saldo_bbs: novoSaldo,
          bloqueado: novoSaldo <= 0,
          atualizado_em: new Date().toISOString()
        })
        .eq('id', selectedChatbot.id);

      if (error) throw error;

      toast({
        title: "Pacote alterado",
        description: `O chatbot "${selectedChatbot.nome}" foi movido para o pacote ${newPackage?.nome || 'Sem pacote'}. Saldo: ${novoSaldo.toLocaleString()} BBs`,
      });

      setChangePackageModalOpen(false);
      fetchData();
    } catch (error: any) {
      toast({
        title: "Erro",
        description: "Erro ao alterar pacote: " + error.message,
        variant: "destructive",
      });
    }
  };

  const handleManualRecharge = async () => {
    if (!rechargeChatbot || rechargeBBs <= 0 || !user?.id) return;
    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      const newSaldo = (rechargeChatbot.saldo_bbs || 0) + rechargeBBs;
      const { error } = await supabase
        .from('chatbots')
        .update({ saldo_bbs: newSaldo, bloqueado: false, atualizado_em: new Date().toISOString() })
        .eq('id', rechargeChatbot.id);
      if (error) throw error;
      await supabase.from('historico_recargas').insert({
        chatbot_id: rechargeChatbot.id, usuario_id: user.id, bbs_adicionados: rechargeBBs,
        saldo_anterior: rechargeChatbot.saldo_bbs || 0, saldo_novo: newSaldo, tipo: 'admin_manual'
      });
      toast({ title: "Sucesso", description: `${rechargeBBs.toLocaleString()} BBs adicionados` });
      setRechargeModalOpen(false);
      fetchData();
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    }
  };

  const togglePackageExpand = (pacoteId: string) => {
    setExpandedPackages(prev => 
      prev.includes(pacoteId) 
        ? prev.filter(id => id !== pacoteId)
        : [...prev, pacoteId]
    );
  };

  const getChatbotsByPackage = (pacoteId: string | null) => {
    return chatbots.filter(c => c.pacote_id === pacoteId);
  };

  const getVisualLabel = (tipo: Pacote['tipo']) => {
    switch (tipo) {
      case 'starter':
        return 'Verde';
      case 'business':
        return 'Azul';
      case 'enterprise':
        return 'Roxo';
      default:
        return '—';
    }
  };

  const getPackageColor = (tipo: Pacote['tipo'] | string) => {
    switch (tipo) {
      case 'starter':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'business':
        return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'enterprise':
        return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const getProgressColor = (progress: number) => {
    if (progress >= 90) return 'bg-destructive';
    if (progress >= 70) return 'bg-yellow-500';
    return 'bg-primary';
  };

  const filteredChatbots = chatbots.filter(c => 
    c.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.usuario?.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.usuario?.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (user?.tipo !== 'admin') {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground text-center">
              Acesso restrito a administradores.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="w-6 h-6 text-primary" />
            Gestão de Pacotes
          </h1>
          <p className="text-muted-foreground">
            Gerencie pacotes, limites de BBs e associações de chatbots
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          <Button onClick={handleCreatePackage}>
            <Plus className="w-4 h-4 mr-2" />
            Novo Pacote
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Package className="w-8 h-8 text-primary" />
              <div>
                <p className="text-2xl font-bold">{pacotes.filter(p => p.ativo).length}</p>
                <p className="text-sm text-muted-foreground">Pacotes Ativos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Bot className="w-8 h-8 text-blue-500" />
              <div>
                <p className="text-2xl font-bold">{chatbots.length}</p>
                <p className="text-sm text-muted-foreground">Chatbots Totais</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Coins className="w-8 h-8 text-yellow-500" />
              <div>
                <p className="text-2xl font-bold">
                  {chatbots.reduce((sum, c) => sum + (c.bbs_consumidos || 0), 0).toLocaleString()}
                </p>
                <p className="text-sm text-muted-foreground">BBs Consumidos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-8 h-8 text-destructive" />
              <div>
                <p className="text-2xl font-bold">{chatbots.filter(c => c.bloqueado).length}</p>
                <p className="text-sm text-muted-foreground">Bloqueados</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Packages List */}
      <Card>
        <CardHeader>
          <CardTitle>Pacotes e Chatbots Associados</CardTitle>
          <CardDescription>
            Expanda cada pacote para ver os chatbots vinculados e seu consumo
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar chatbot ou usuário..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Packages accordion */}
          <div className="space-y-2">
            {pacotes.filter(p => p.ativo).map(pacote => {
              const packageChatbots = getChatbotsByPackage(pacote.id);
              const isExpanded = expandedPackages.includes(pacote.id);
              const totalConsumed = packageChatbots.reduce((sum, c) => sum + (c.bbs_consumidos || 0), 0);
              const totalBalance = packageChatbots.reduce((sum, c) => sum + (c.saldo_bbs || 0), 0);

              return (
                <div key={pacote.id} className="border rounded-lg overflow-hidden">
                  <div 
                    className="flex items-center justify-between p-4 bg-card hover:bg-accent/50 cursor-pointer"
                    onClick={() => togglePackageExpand(pacote.id)}
                  >
                    <div className="flex items-center gap-3 flex-wrap">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <Badge variant="outline" className={getPackageColor(pacote.tipo)}>
                        {getVisualLabel(pacote.tipo)}
                      </Badge>
                      <span className="font-medium">{pacote.nome}</span>
                      <span className="text-muted-foreground">
                        ({packageChatbots.length} chatbots)
                      </span>
                      {pacote.detalhes && pacote.detalhes.length > 0 && (
                        <div className="flex flex-wrap gap-1 ml-2">
                          {pacote.detalhes.map((d, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {d}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-sm text-right">
                        <p>{pacote.bbs_incluidos.toLocaleString()} BBs</p>
                        <p className="text-muted-foreground">{pacote.preco_kz.toLocaleString()} Kz</p>
                      </div>
                      <div className="flex gap-1">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={(e) => { e.stopPropagation(); handleEditPackage(pacote); }}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={(e) => { e.stopPropagation(); handleDeletePackage(pacote); }}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && packageChatbots.length > 0 && (
                    <div className="border-t">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Chatbot</TableHead>
                            <TableHead>Usuário</TableHead>
                            <TableHead className="text-right">BBs Plano</TableHead>
                            <TableHead className="text-right">Consumidos</TableHead>
                            <TableHead className="text-right">Saldo</TableHead>
                            <TableHead>Progresso</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {packageChatbots.map(chatbot => {
                            const totalBbs = pacote.bbs_incluidos;
                            const consumed = chatbot.bbs_consumidos || 0;
                            const progress = totalBbs > 0 ? (consumed / totalBbs) * 100 : 0;

                            return (
                              <TableRow key={chatbot.id}>
                                <TableCell className="font-medium">{chatbot.nome}</TableCell>
                                <TableCell>
                                  <div>
                                    <p className="text-sm">{chatbot.usuario?.nome}</p>
                                    <p className="text-xs text-muted-foreground">{chatbot.usuario?.email}</p>
                                  </div>
                                </TableCell>
                                <TableCell className="text-right">{totalBbs.toLocaleString()}</TableCell>
                                <TableCell className="text-right">{consumed.toFixed(2)}</TableCell>
                                <TableCell className="text-right">{(chatbot.saldo_bbs || 0).toLocaleString()}</TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Progress 
                                      value={Math.min(progress, 100)} 
                                      className="w-20 h-2"
                                    />
                                    <span className="text-xs">{progress.toFixed(1)}%</span>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  {chatbot.bloqueado ? (
                                    <Badge variant="destructive">Bloqueado</Badge>
                                  ) : (
                                    <Badge variant="outline" className="bg-green-500/10 text-green-500">Ativo</Badge>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <div className="flex gap-1">
                                    <Button 
                                      variant="outline" 
                                      size="sm"
                                      onClick={() => handleChangePackage(chatbot)}
                                    >
                                      Alterar
                                    </Button>
                                    <Button 
                                      variant="secondary" 
                                      size="sm"
                                      onClick={() => {
                                        setRechargeChatbot(chatbot);
                                        setRechargeBBs(0);
                                        setRechargeModalOpen(true);
                                      }}
                                    >
                                      <Coins className="w-3 h-3 mr-1" />
                                      +BBs
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  {isExpanded && packageChatbots.length === 0 && (
                    <div className="p-4 text-center text-muted-foreground border-t">
                      Nenhum chatbot vinculado a este pacote
                    </div>
                  )}
                </div>
              );
            })}

            {/* Chatbots without package */}
            {(() => {
              const noPackageChatbots = getChatbotsByPackage(null);
              if (noPackageChatbots.length === 0) return null;

              const isExpanded = expandedPackages.includes('no-package');

              return (
                <div className="border rounded-lg overflow-hidden border-dashed">
                  <div 
                    className="flex items-center justify-between p-4 bg-muted/50 hover:bg-muted cursor-pointer"
                    onClick={() => togglePackageExpand('no-package')}
                  >
                    <div className="flex items-center gap-3">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <Badge variant="secondary">SEM PACOTE</Badge>
                      <span className="font-medium text-muted-foreground">
                        Chatbots sem pacote ({noPackageChatbots.length})
                      </span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Chatbot</TableHead>
                            <TableHead>Usuário</TableHead>
                            <TableHead className="text-right">Saldo</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {noPackageChatbots.map(chatbot => (
                            <TableRow key={chatbot.id}>
                              <TableCell className="font-medium">{chatbot.nome}</TableCell>
                              <TableCell>
                                <div>
                                  <p className="text-sm">{chatbot.usuario?.nome}</p>
                                  <p className="text-xs text-muted-foreground">{chatbot.usuario?.email}</p>
                                </div>
                              </TableCell>
                              <TableCell className="text-right">{(chatbot.saldo_bbs || 0).toLocaleString()}</TableCell>
                              <TableCell>
                                {chatbot.bloqueado ? (
                                  <Badge variant="destructive">Bloqueado</Badge>
                                ) : (
                                  <Badge variant="outline" className="bg-green-500/10 text-green-500">Ativo</Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="flex gap-1">
                                  <Button 
                                    variant="outline" 
                                    size="sm"
                                    onClick={() => handleChangePackage(chatbot)}
                                  >
                                    Atribuir Pacote
                                  </Button>
                                  <Button 
                                    variant="secondary" 
                                    size="sm"
                                    onClick={() => {
                                      setRechargeChatbot(chatbot);
                                      setRechargeBBs(0);
                                      setRechargeModalOpen(true);
                                    }}
                                  >
                                    <Coins className="w-3 h-3 mr-1" />
                                    +BBs
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </CardContent>
      </Card>

      {/* Create/Edit Package Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingPackage ? 'Editar Pacote' : 'Novo Pacote'}
            </DialogTitle>
            <DialogDescription>
              {editingPackage ? 'Atualize as informações do pacote' : 'Crie um novo pacote de BBs'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nome">Nome do Pacote *</Label>
              <Input
                id="nome"
                value={formData.nome}
                onChange={(e) => setFormData(prev => ({ ...prev, nome: e.target.value }))}
                placeholder="Ex: Starter, Business, Enterprise, TESTE..."
              />
              <p className="text-xs text-muted-foreground">
                O nome define a identidade do pacote (ex: Starter, Business, Enterprise, etc.)
              </p>
            </div>
            {/* Categoria Visual (apenas cor do selo, sem nomes de outros pacotes) */}
            <div className="space-y-2">
              <Label htmlFor="tipo">Categoria Visual</Label>
              <Select
                value={formData.tipo}
                onValueChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    tipo: value as 'starter' | 'business' | 'enterprise',
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma cor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="starter">Verde</SelectItem>
                  <SelectItem value="business">Azul</SelectItem>
                  <SelectItem value="enterprise">Roxo</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Define apenas a cor do selo do pacote.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bbs">BBs Incluídos *</Label>
              <Input
                id="bbs"
                type="number"
                min="1"
                value={formData.bbs_incluidos}
                onChange={(e) => setFormData(prev => ({ ...prev, bbs_incluidos: parseInt(e.target.value) || 0 }))}
                placeholder="Ex: 5000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="preco">Preço (Kz) *</Label>
              <Input
                id="preco"
                type="number"
                min="0"
                step="0.01"
                value={formData.preco_kz}
                onChange={(e) => setFormData(prev => ({ ...prev, preco_kz: parseFloat(e.target.value) || 0 }))}
                placeholder="Ex: 15000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="custo">Custo por BB *</Label>
              <Input
                id="custo"
                type="number"
                min="0.001"
                step="0.001"
                value={formData.custo_por_bb}
                onChange={(e) => setFormData(prev => ({ ...prev, custo_por_bb: parseFloat(e.target.value) || 0 }))}
                placeholder="Ex: 0.1"
              />
            </div>

            {/* Campo de detalhes múltiplos */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Tag className="w-4 h-4" />
                Detalhes do Pacote
              </Label>
              <p className="text-xs text-muted-foreground">
                Adicione detalhes personalizados (ex: Agente, Assistente, Suporte 24h)
              </p>
              <div className="flex gap-2">
                <Input
                  value={newDetalhe}
                  onChange={(e) => setNewDetalhe(e.target.value)}
                  placeholder="Digite um detalhe..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newDetalhe.trim()) {
                      e.preventDefault();
                      setFormData(prev => ({
                        ...prev,
                        detalhes: [...prev.detalhes, newDetalhe.trim()]
                      }));
                      setNewDetalhe('');
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    if (newDetalhe.trim()) {
                      setFormData(prev => ({
                        ...prev,
                        detalhes: [...prev.detalhes, newDetalhe.trim()]
                      }));
                      setNewDetalhe('');
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {formData.detalhes.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {formData.detalhes.map((detalhe, index) => (
                    <Badge 
                      key={index} 
                      variant="secondary"
                      className="flex items-center gap-1 px-3 py-1"
                    >
                      {detalhe}
                      <button
                        type="button"
                        onClick={() => {
                          setFormData(prev => ({
                            ...prev,
                            detalhes: prev.detalhes.filter((_, i) => i !== index)
                          }));
                        }}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSavePackage}>
              {editingPackage ? 'Salvar' : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Package Modal */}
      <Dialog open={changePackageModalOpen} onOpenChange={setChangePackageModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Alterar Pacote do Chatbot</DialogTitle>
            <DialogDescription>
              Selecione o novo pacote para "{selectedChatbot?.nome}"
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Pacote Atual</Label>
              <p className="text-sm text-muted-foreground">
                {selectedChatbot?.pacote?.nome || 'Sem pacote'}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="newPackage">Novo Pacote</Label>
              <Select
                value={newPackageId}
                onValueChange={setNewPackageId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um pacote" />
                </SelectTrigger>
                <SelectContent>
                  {pacotes.filter(p => p.ativo).map(pacote => (
                    <SelectItem key={pacote.id} value={pacote.id}>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={getPackageColor(pacote.tipo)}>
                          {pacote.tipo}
                        </Badge>
                        {pacote.nome} - {pacote.bbs_incluidos.toLocaleString()} BBs
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {newPackageId && newPackageId !== selectedChatbot?.pacote_id && (
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm">
                  <strong>Nota:</strong> Ao alterar o pacote, o saldo de BBs será resetado para o valor do novo pacote.
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setChangePackageModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSavePackageChange}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual Recharge Modal */}
      <Dialog open={rechargeModalOpen} onOpenChange={setRechargeModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Coins className="w-5 h-5 text-yellow-500" />
              Adicionar BBs: {rechargeChatbot?.nome}
            </DialogTitle>
            <DialogDescription>
              Saldo atual: {(rechargeChatbot?.saldo_bbs || 0).toLocaleString()} BBs
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Quantidade de BBs a adicionar</Label>
              <Input
                type="number"
                min="1"
                step="100"
                value={rechargeBBs}
                onChange={(e) => setRechargeBBs(parseInt(e.target.value) || 0)}
                placeholder="Ex: 1000"
              />
            </div>
            {rechargeBBs > 0 && (
              <div className="p-3 bg-primary/10 rounded-lg">
                <p className="text-sm">Novo saldo: <strong>{((rechargeChatbot?.saldo_bbs || 0) + rechargeBBs).toLocaleString()} BBs</strong></p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRechargeModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleManualRecharge} disabled={rechargeBBs <= 0}>Adicionar BBs</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
