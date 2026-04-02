import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { 
  Coins, 
  Loader2, 
  Plus,
  Copy,
  CheckCircle,
  Trash2
} from 'lucide-react';

interface AdminRechargeCodesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PlanoRecarga {
  id: string;
  nome: string;
  tipo: string;
  bbs_incluidos: number;
  preco_kz: number;
}

interface CodigoRecarga {
  id: string;
  codigo: string;
  bbs: number;
  usado: boolean;
  criado_em: string;
  plano_recarga: { nome: string };
  usado_por_usuario?: { nome: string; email: string };
}

export default function AdminRechargeCodesModal({ isOpen, onClose }: AdminRechargeCodesModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [planos, setPlanos] = useState<PlanoRecarga[]>([]);
  const [codigos, setCodigos] = useState<CodigoRecarga[]>([]);
  const [selectedPlano, setSelectedPlano] = useState<string>('');
  const [quantidade, setQuantidade] = useState(1);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchData();
    }
  }, [isOpen]);

  const fetchData = async () => {
    if (!user?.id) return;
    
    setLoading(true);
    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      const { data: planosData } = await supabase
        .from('planos_recarga')
        .select('*')
        .eq('ativo', true)
        .order('preco_kz');

      setPlanos(planosData || []);

      const { data: codigosData } = await supabase
        .from('codigos_recarga')
        .select(`
          *,
          plano_recarga:planos_recarga(nome),
          usado_por_usuario:usuarios!codigos_recarga_usado_por_fkey(nome, email)
        `)
        .order('criado_em', { ascending: false })
        .limit(50);

      setCodigos(codigosData as any[] || []);
    } catch (error) {
      console.error('Erro ao buscar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateCodes = async () => {
    if (!selectedPlano || quantidade < 1) {
      toast({ title: 'Erro', description: 'Selecione um plano e quantidade válida', variant: 'destructive' });
      return;
    }

    setGenerating(true);
    try {
      const plano = planos.find(p => p.id === selectedPlano);
      if (!plano) return;

      const newCodes = [];
      for (let i = 0; i < quantidade; i++) {
        const { data: codigo } = await supabase.rpc('generate_recharge_code');
        
        const { error } = await supabase
          .from('codigos_recarga')
          .insert({
            codigo,
            plano_recarga_id: selectedPlano,
            bbs: plano.bbs_incluidos,
            criado_por: user?.id
          });

        if (!error) newCodes.push(codigo);
      }

      toast({
        title: 'Códigos gerados!',
        description: `${newCodes.length} código(s) gerado(s) com sucesso.`
      });

      fetchData();
    } catch (error: any) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyCode = async (codigo: string, id: string) => {
    await navigator.clipboard.writeText(codigo);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast({ title: 'Copiado!', description: 'Código copiado para a área de transferência' });
  };

  const handleDeleteCode = async (id: string) => {
    try {
      await supabase.from('codigos_recarga').delete().eq('id', id);
      toast({ title: 'Excluído', description: 'Código removido com sucesso' });
      fetchData();
    } catch (error) {
      toast({ title: 'Erro', description: 'Não foi possível excluir', variant: 'destructive' });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-primary" />
            Gerenciar Códigos de Recarga
          </DialogTitle>
          <DialogDescription>Gere e gerencie códigos de recarga para usuários</DialogDescription>
        </DialogHeader>

        {/* Generator */}
        <Card className="border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Gerar Novos Códigos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2">
                <Label>Plano de Recarga</Label>
                <Select value={selectedPlano} onValueChange={setSelectedPlano}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um plano" />
                  </SelectTrigger>
                  <SelectContent>
                    {planos.map(plano => (
                      <SelectItem key={plano.id} value={plano.id}>
                        {plano.nome} - {plano.bbs_incluidos.toLocaleString()} BBs ({plano.preco_kz.toLocaleString()} Kz)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Quantidade</Label>
                <Input 
                  type="number" 
                  min={1} 
                  max={20}
                  value={quantidade} 
                  onChange={e => setQuantidade(parseInt(e.target.value) || 1)} 
                />
              </div>
            </div>
            <Button onClick={handleGenerateCodes} disabled={generating || !selectedPlano} className="w-full gap-2">
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Gerar {quantidade} Código(s)
            </Button>
          </CardContent>
        </Card>

        {/* Codes List */}
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : codigos.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhum código gerado ainda</p>
          ) : (
            codigos.map(codigo => (
              <div key={codigo.id} className="flex items-center justify-between p-3 rounded-lg border bg-card">
                <div className="flex items-center gap-3">
                  <code className="font-mono text-sm bg-muted px-2 py-1 rounded">{codigo.codigo}</code>
                  <Badge variant={codigo.usado ? "secondary" : "default"}>
                    {codigo.usado ? 'Usado' : `${codigo.bbs.toLocaleString()} BBs`}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{codigo.plano_recarga?.nome}</span>
                </div>
                <div className="flex items-center gap-2">
                  {codigo.usado ? (
                    <span className="text-xs text-muted-foreground">{codigo.usado_por_usuario?.nome}</span>
                  ) : (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => handleCopyCode(codigo.codigo, codigo.id)}>
                        {copiedId === codigo.id ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDeleteCode(codigo.id)} className="text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
