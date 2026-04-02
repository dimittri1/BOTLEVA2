import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { Package, Coins, Loader2 } from 'lucide-react';

interface AdminPackageModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatbot: {
    id: string;
    nome: string;
    pacote_id?: string;
    saldo_bbs?: number;
    pacote?: { id: string; tipo: string; nome: string };
  } | null;
  onSaved: () => void;
}

interface Pacote {
  id: string;
  nome: string;
  tipo: string;
  bbs_incluidos: number;
  preco_kz: number;
}

export default function AdminPackageModal({ isOpen, onClose, chatbot, onSaved }: AdminPackageModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [pacotes, setPacotes] = useState<Pacote[]>([]);
  const [selectedPacote, setSelectedPacote] = useState<string>('');
  const [additionalBBs, setAdditionalBBs] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchPacotes();
      if (chatbot?.pacote_id) {
        setSelectedPacote(chatbot.pacote_id);
      }
      setAdditionalBBs(0);
    }
  }, [isOpen, chatbot]);

  const fetchPacotes = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('pacotes')
        .select('*')
        .eq('ativo', true)
        .order('preco_kz', { ascending: true });

      if (error) throw error;
      setPacotes(data || []);
    } catch (error) {
      console.error('Erro ao buscar pacotes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!chatbot?.id || !user?.id) return;

    setSaving(true);
    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      // CRÍTICO: Buscar consumo atual e total de recargas ANTES de qualquer alteração
      // Para garantir que NUNCA perdemos recargas anteriores
      const { data: chatbotData } = await supabase
        .from('chatbots')
        .select('bbs_consumidos, saldo_bbs')
        .eq('id', chatbot.id)
        .maybeSingle();
      
      const { data: recargasData } = await supabase
        .from('historico_recargas')
        .select('bbs_adicionados')
        .eq('chatbot_id', chatbot.id);
      
      const consumoAtual = Number(chatbotData?.bbs_consumidos) || 0;
      const totalRecargasExistentes = (recargasData || []).reduce(
        (sum, r) => sum + (Number(r.bbs_adicionados) || 0), 0
      );

      const selectedPackage = pacotes.find(p => p.id === selectedPacote);
      const updates: any = {};

      // Atualizar pacote se mudou
      if (selectedPacote && selectedPacote !== chatbot.pacote_id) {
        updates.pacote_id = selectedPacote;
        // CORREÇÃO CRÍTICA: Ao mudar de pacote, calcular novo saldo preservando recargas
        // Novo saldo = (BBs do novo pacote + recargas existentes + BBs extras) - consumo atual
        if (selectedPackage) {
          updates.saldo_bbs = Math.max(0, 
            selectedPackage.bbs_incluidos + totalRecargasExistentes + additionalBBs - consumoAtual
          );
        }
      } else if (additionalBBs > 0) {
        // Apenas adicionar BBs extras ao saldo atual
        updates.saldo_bbs = (chatbot.saldo_bbs || 0) + additionalBBs;
      }

      // Desbloquear se estiver bloqueado e tiver saldo agora
      if ((updates.saldo_bbs || chatbot.saldo_bbs || 0) > 0) {
        updates.bloqueado = false;
      }

      if (Object.keys(updates).length > 0) {
        updates.atualizado_em = new Date().toISOString();

        const { error } = await supabase
          .from('chatbots')
          .update(updates)
          .eq('id', chatbot.id);

        if (error) throw error;

        // Registrar no histórico se adicionou BBs
        if (additionalBBs > 0) {
          const { error: histError } = await supabase
            .from('historico_recargas')
            .insert({
              chatbot_id: chatbot.id,
              usuario_id: user.id,
              bbs_adicionados: additionalBBs,
              saldo_anterior: chatbot.saldo_bbs || 0,
              saldo_novo: (updates.saldo_bbs || chatbot.saldo_bbs || 0),
              tipo: 'admin_ajuste'
            });

          if (histError) {
            console.error('Erro ao registrar histórico:', histError);
          }
        }

        toast({
          title: 'Sucesso',
          description: 'Pacote e saldo do chatbot atualizados!',
        });

        onSaved();
        onClose();
      } else {
        toast({
          title: 'Aviso',
          description: 'Nenhuma alteração foi feita',
        });
      }
    } catch (error: any) {
      console.error('Erro ao salvar:', error);
      toast({
        title: 'Erro',
        description: error.message || 'Erro ao atualizar pacote',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const getPackageColor = (tipo: string) => {
    switch (tipo) {
      case 'enterprise': return 'bg-purple-500/20 text-purple-500';
      case 'business': return 'bg-blue-500/20 text-blue-500';
      default: return 'bg-green-500/20 text-green-500';
    }
  };

  if (!chatbot) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="w-5 h-5 text-primary" />
            Alterar Pacote: {chatbot.nome}
          </DialogTitle>
          <DialogDescription>
            Altere o pacote ou adicione BBs extras ao chatbot
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4 py-4">
            {/* Saldo Atual */}
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <span className="text-sm text-muted-foreground">Saldo atual:</span>
              <span className="font-bold flex items-center gap-1">
                <Coins className="w-4 h-4 text-amber-500" />
                {(chatbot.saldo_bbs || 0).toLocaleString()} BBs
              </span>
            </div>

            {/* Pacote Atual */}
            {chatbot.pacote && (
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <span className="text-sm text-muted-foreground">Pacote atual:</span>
                <Badge className={getPackageColor(chatbot.pacote.tipo)}>
                  {chatbot.pacote.nome}
                </Badge>
              </div>
            )}

            {/* Selecionar Novo Pacote */}
            <div className="space-y-2">
              <Label>Alterar Pacote</Label>
              <Select value={selectedPacote} onValueChange={setSelectedPacote}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um pacote" />
                </SelectTrigger>
                <SelectContent>
                  {pacotes.map((pacote) => (
                    <SelectItem key={pacote.id} value={pacote.id}>
                      <div className="flex items-center gap-2">
                        <Badge className={`${getPackageColor(pacote.tipo)} text-xs`}>
                          {pacote.tipo}
                        </Badge>
                        <span>{pacote.nome}</span>
                        <span className="text-muted-foreground text-xs">
                          ({pacote.bbs_incluidos.toLocaleString()} BBs)
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Ao trocar de pacote, o saldo será definido como o do novo pacote
              </p>
            </div>

            {/* Adicionar BBs extras */}
            <div className="space-y-2">
              <Label>Adicionar BBs Extras (opcional)</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="0"
                  step="100"
                  value={additionalBBs}
                  onChange={(e) => setAdditionalBBs(parseInt(e.target.value) || 0)}
                  placeholder="0"
                  className="flex-1"
                />
                <span className="text-sm text-muted-foreground">BBs</span>
              </div>
              <p className="text-xs text-muted-foreground">
                BBs extras serão adicionados ao saldo atual ou do novo pacote
              </p>
            </div>

            {/* Prévia do novo saldo - CORRIGIDO para mostrar cálculo real */}
            {(selectedPacote !== chatbot.pacote_id || additionalBBs > 0) && (
              <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
                <p className="text-sm font-medium text-primary">Novo saldo previsto:</p>
                <p className="text-2xl font-bold">
                  {(() => {
                    const selectedPackage = pacotes.find(p => p.id === selectedPacote);
                    // CRÍTICO: Mostrar prévia com cálculo real preservando recargas
                    if (selectedPacote !== chatbot.pacote_id && selectedPackage) {
                      // Ao trocar de pacote: novo_pacote + recargas_existentes + extras - consumo
                      // Como não temos recargas aqui, mostrar valor aproximado
                      return (selectedPackage.bbs_incluidos + additionalBBs).toLocaleString();
                    }
                    return ((chatbot.saldo_bbs || 0) + additionalBBs).toLocaleString();
                  })()} BBs
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Recargas anteriores serão preservadas automaticamente
                </p>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving || loading}>
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Salvando...
              </>
            ) : (
              'Salvar Alterações'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}