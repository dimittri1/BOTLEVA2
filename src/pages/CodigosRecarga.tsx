import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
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
  Ticket, 
  Plus, 
  Copy, 
  Trash2, 
  RefreshCw,
  Search,
  Check,
  Clock,
  XCircle,
  Coins
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface PlanoRecarga {
  id: string;
  nome: string;
  tipo: string;
  bbs_incluidos: number;
  preco_kz: number;
  ativo: boolean;
}

interface CodigoRecarga {
  id: string;
  codigo: string;
  bbs: number;
  usado: boolean;
  usado_em: string | null;
  criado_em: string;
  plano_recarga_id: string;
  plano_recarga?: { nome: string; tipo: string };
  usado_por_usuario?: { nome: string; email: string };
  chatbot?: { nome: string };
}

export default function CodigosRecarga() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [loading, setLoading] = useState(true);
  const [codes, setCodes] = useState<CodigoRecarga[]>([]);
  const [planos, setPlanos] = useState<PlanoRecarga[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  
  // Generate modal
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [selectedPlano, setSelectedPlano] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [generating, setGenerating] = useState(false);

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

      // Fetch recharge plans
      const { data: planosData, error: planosError } = await supabase
        .from('planos_recarga')
        .select('*')
        .eq('ativo', true)
        .order('bbs_incluidos');

      if (planosError) throw planosError;
      setPlanos(planosData || []);
      
      if (planosData && planosData.length > 0 && !selectedPlano) {
        setSelectedPlano(planosData[0].id);
      }

      // Fetch codes
      const { data: codesData, error: codesError } = await supabase
        .from('codigos_recarga')
        .select(`
          *,
          plano_recarga:planos_recarga(nome, tipo),
          usado_por_usuario:usuarios!codigos_recarga_usado_por_fkey(nome, email),
          chatbot:chatbots(nome)
        `)
        .order('criado_em', { ascending: false });

      if (codesError) throw codesError;
      setCodes(codesData as any[] || []);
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

  const handleGenerateCodes = async () => {
    if (!selectedPlano || quantity < 1) return;

    setGenerating(true);
    try {
      const plano = planos.find(p => p.id === selectedPlano);
      if (!plano) throw new Error('Plano não encontrado');

      const codesToInsert = [];
      for (let i = 0; i < quantity; i++) {
        const { data: codeData, error: codeError } = await supabase.rpc('generate_recharge_code');
        if (codeError) throw codeError;

        codesToInsert.push({
          codigo: codeData,
          plano_recarga_id: selectedPlano,
          bbs: plano.bbs_incluidos,
          criado_por: user?.id,
          usado: false
        });
      }

      const { error } = await supabase
        .from('codigos_recarga')
        .insert(codesToInsert);

      if (error) throw error;

      toast({
        title: "Códigos gerados",
        description: `${quantity} código(s) gerado(s) com sucesso!`,
      });

      setGenerateModalOpen(false);
      setQuantity(1);
      fetchData();
    } catch (error: any) {
      toast({
        title: "Erro",
        description: "Erro ao gerar códigos: " + error.message,
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
      toast({
        title: "Copiado!",
        description: "Código copiado para a área de transferência",
      });
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível copiar o código",
        variant: "destructive",
      });
    }
  };

  const handleDeleteCode = async (codeId: string) => {
    if (!confirm('Deseja realmente excluir este código?')) return;

    try {
      const { error } = await supabase
        .from('codigos_recarga')
        .delete()
        .eq('id', codeId);

      if (error) throw error;

      toast({
        title: "Código excluído",
        description: "O código foi excluído com sucesso",
      });

      fetchData();
    } catch (error: any) {
      toast({
        title: "Erro",
        description: "Erro ao excluir código: " + error.message,
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (code: CodigoRecarga) => {
    if (code.usado) {
      return (
        <Badge variant="secondary" className="bg-green-500/10 text-green-500">
          <Check className="w-3 h-3 mr-1" />
          Usado
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="bg-blue-500/10 text-blue-500">
        <Clock className="w-3 h-3 mr-1" />
        Disponível
      </Badge>
    );
  };

  const getPlanBadgeColor = (tipo: string) => {
    switch (tipo) {
      case 'sos': return 'bg-red-500/10 text-red-500 border-red-500/20';
      case 'basic': return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'plus': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'max': return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const filteredCodes = codes.filter(code => {
    const matchesSearch = 
      code.codigo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      code.usado_por_usuario?.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      code.chatbot?.nome?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = 
      filterStatus === 'all' || 
      (filterStatus === 'used' && code.usado) ||
      (filterStatus === 'available' && !code.usado);
    
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: codes.length,
    used: codes.filter(c => c.usado).length,
    available: codes.filter(c => !c.usado).length,
    totalBbs: codes.filter(c => c.usado).reduce((sum, c) => sum + c.bbs, 0)
  };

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
            <Ticket className="w-6 h-6 text-primary" />
            Códigos de Recarga
          </h1>
          <p className="text-muted-foreground">
            Gere e gerencie códigos de recarga para chatbots
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          <Button onClick={() => setGenerateModalOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Gerar Códigos
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Ticket className="w-8 h-8 text-primary" />
              <div>
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-sm text-muted-foreground">Total de Códigos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Check className="w-8 h-8 text-green-500" />
              <div>
                <p className="text-2xl font-bold">{stats.used}</p>
                <p className="text-sm text-muted-foreground">Utilizados</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Clock className="w-8 h-8 text-blue-500" />
              <div>
                <p className="text-2xl font-bold">{stats.available}</p>
                <p className="text-sm text-muted-foreground">Disponíveis</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Coins className="w-8 h-8 text-yellow-500" />
              <div>
                <p className="text-2xl font-bold">{stats.totalBbs.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">BBs Distribuídos</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Table */}
      <Card>
        <CardHeader>
          <CardTitle>Lista de Códigos</CardTitle>
          <CardDescription>
            Todos os códigos de recarga gerados
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar código, usuário ou chatbot..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="available">Disponíveis</SelectItem>
                <SelectItem value="used">Utilizados</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Plano</TableHead>
                <TableHead className="text-right">BBs</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Usado Por</TableHead>
                <TableHead>Chatbot</TableHead>
                <TableHead>Criado Em</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCodes.map(code => (
                <TableRow key={code.id}>
                  <TableCell>
                    <code className="bg-muted px-2 py-1 rounded text-sm font-mono">
                      {code.codigo}
                    </code>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={getPlanBadgeColor(code.plano_recarga?.tipo || '')}>
                      {code.plano_recarga?.nome}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {code.bbs.toLocaleString()}
                  </TableCell>
                  <TableCell>{getStatusBadge(code)}</TableCell>
                  <TableCell>
                    {code.usado_por_usuario ? (
                      <div>
                        <p className="text-sm">{code.usado_por_usuario.nome}</p>
                        <p className="text-xs text-muted-foreground">{code.usado_por_usuario.email}</p>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {code.chatbot?.nome || <span className="text-muted-foreground">-</span>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(code.criado_em), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopyCode(code.codigo)}
                        disabled={code.usado}
                      >
                        {copiedCode === code.codigo ? (
                          <Check className="w-4 h-4 text-green-500" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteCode(code.id)}
                        disabled={code.usado}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filteredCodes.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                    Nenhum código encontrado
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Generate Modal */}
      <Dialog open={generateModalOpen} onOpenChange={setGenerateModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gerar Códigos de Recarga</DialogTitle>
            <DialogDescription>
              Selecione o plano e a quantidade de códigos a serem gerados
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Plano de Recarga</Label>
              <Select value={selectedPlano} onValueChange={setSelectedPlano}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um plano" />
                </SelectTrigger>
                <SelectContent>
                  {planos.map(plano => (
                    <SelectItem key={plano.id} value={plano.id}>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={getPlanBadgeColor(plano.tipo)}>
                          {plano.tipo.toUpperCase()}
                        </Badge>
                        {plano.nome} - {plano.bbs_incluidos.toLocaleString()} BBs
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Quantidade</Label>
              <Input
                type="number"
                min={1}
                max={50}
                value={quantity}
                onChange={(e) => setQuantity(Math.min(50, Math.max(1, parseInt(e.target.value) || 1)))}
              />
              <p className="text-xs text-muted-foreground">Máximo: 50 códigos por vez</p>
            </div>

            {selectedPlano && (
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm">
                  <strong>Total de BBs:</strong>{' '}
                  {((planos.find(p => p.id === selectedPlano)?.bbs_incluidos || 0) * quantity).toLocaleString()} BBs
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setGenerateModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleGenerateCodes} disabled={generating || !selectedPlano}>
              {generating ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Gerando...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  Gerar {quantity} Código{quantity > 1 ? 's' : ''}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
