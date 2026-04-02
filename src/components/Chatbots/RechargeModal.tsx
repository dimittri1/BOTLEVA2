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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { 
  Coins, 
  Loader2, 
  CheckCircle,
  History,
  Package,
  CreditCard
} from 'lucide-react';
import PackageBadge from './PackageBadge';

interface RechargeModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatbot: {
    id: string;
    nome: string;
    saldo_bbs?: number;
    bloqueado?: boolean;
    pacote?: { tipo: string; nome: string };
  } | null;
  onSuccess?: () => void;
}

interface PlanoRecarga {
  id: string;
  nome: string;
  tipo: string;
  bbs_incluidos: number;
  preco_kz: number;
  custo_por_bb: number;
}

interface HistoricoRecarga {
  id: string;
  bbs_adicionados: number;
  saldo_anterior: number;
  saldo_novo: number;
  tipo: string;
  criado_em: string;
}

export default function RechargeModal({ isOpen, onClose, chatbot, onSuccess }: RechargeModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [planos, setPlanos] = useState<PlanoRecarga[]>([]);
  const [historico, setHistorico] = useState<HistoricoRecarga[]>([]);
  const [codigo, setCodigo] = useState('');
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen && chatbot?.id) {
      fetchData();
      setSuccess(false);
      setCodigo('');
    }
  }, [isOpen, chatbot?.id]);

  const fetchData = async () => {
    if (!chatbot?.id || !user?.id) return;
    
    setLoading(true);
    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      // Buscar planos de recarga
      const { data: planosData, error: planosError } = await supabase
        .from('planos_recarga')
        .select('*')
        .eq('ativo', true)
        .order('preco_kz');

      if (planosError) throw planosError;
      setPlanos(planosData || []);

      // Buscar histórico de recargas
      const { data: historicoData, error: historicoError } = await supabase
        .from('historico_recargas')
        .select('*')
        .eq('chatbot_id', chatbot.id)
        .order('criado_em', { ascending: false })
        .limit(20);

      if (historicoError) throw historicoError;
      setHistorico(historicoData || []);

    } catch (error: any) {
      console.error('Erro ao buscar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyCode = async () => {
    if (!codigo.trim() || !chatbot?.id || !user?.id) {
      toast({
        title: 'Erro',
        description: 'Por favor, insira um código válido',
        variant: 'destructive'
      });
      return;
    }
    
    setApplying(true);
    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      const { data, error } = await supabase.rpc('aplicar_recarga', {
        p_codigo: codigo.trim().toUpperCase(),
        p_chatbot_id: chatbot.id,
        p_usuario_id: user.id
      });

      if (error) throw error;

      const result = data as { sucesso: boolean; erro?: string; bbs_adicionados?: number; saldo_novo?: number };

      if (!result.sucesso) {
        toast({
          title: 'Código inválido',
          description: result.erro || 'O código informado não é válido ou já foi utilizado',
          variant: 'destructive'
        });
        return;
      }

      setSuccess(true);
      
      // Notificar sucesso - indicando que o chatbot foi desbloqueado se estava bloqueado
      const wasBlocked = chatbot.bloqueado;
      toast({
        title: wasBlocked ? 'Chatbot desbloqueado!' : 'Recarga aplicada!',
        description: wasBlocked 
          ? `${result.bbs_adicionados?.toLocaleString()} BBs adicionados. Chatbot reativado e pronto para uso! Saldo: ${result.saldo_novo?.toLocaleString()} BBs`
          : `${result.bbs_adicionados?.toLocaleString()} BBs adicionados. Novo saldo: ${result.saldo_novo?.toLocaleString()} BBs`,
      });

      // Atualizar dados imediatamente
      await fetchData();
      onSuccess?.();
      
      // Fechar após 2.5 segundos para dar tempo de ver a mensagem de sucesso
      setTimeout(() => {
        onClose();
      }, 2500);

    } catch (error: any) {
      console.error('Erro ao aplicar recarga:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível aplicar o código de recarga',
        variant: 'destructive'
      });
    } finally {
      setApplying(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-AO', {
      style: 'decimal',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value) + ' Kz';
  };

  if (!chatbot) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <Coins className="w-5 h-5 text-primary" />
            Recarga: {chatbot.nome}
          </DialogTitle>
          <DialogDescription>
            Adicione BBs ao seu chatbot usando um código de recarga
          </DialogDescription>
        </DialogHeader>

        {/* Current Balance and Plan Info */}
        <div className="py-4 border-b border-border space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Chatbot</p>
              <p className="font-semibold">{chatbot.nome}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Plano Atual</p>
              <Badge className="bg-primary/20 text-primary">
                {chatbot.pacote?.nome || 'Starter'}
              </Badge>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">Saldo atual:</span>
            <PackageBadge
              packageType={chatbot.pacote?.tipo as any}
              packageName={chatbot.pacote?.nome}
              saldoBBs={chatbot.saldo_bbs}
              bloqueado={chatbot.bloqueado}
              size="md"
              showProgress={false}
              hasRecharge={false}
            />
          </div>
          
          {chatbot.bloqueado && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-sm text-red-500 font-medium">
                ⚠️ Este chatbot está bloqueado por falta de saldo. Aplique um código de recarga para desbloqueá-lo.
              </p>
            </div>
          )}
        </div>

        <Tabs defaultValue="recharge" className="mt-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="recharge" className="gap-2">
              <CreditCard className="w-4 h-4" />
              Aplicar Código
            </TabsTrigger>
            <TabsTrigger value="plans" className="gap-2">
              <Package className="w-4 h-4" />
              Planos
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-2">
              <History className="w-4 h-4" />
              Histórico
            </TabsTrigger>
          </TabsList>

          <TabsContent value="recharge" className="space-y-6 mt-6">
            {success ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <CheckCircle className="w-16 h-16 text-green-500 mb-4 animate-bounce" />
                <h3 className="text-xl font-semibold text-foreground">
                  {chatbot.bloqueado ? 'Chatbot desbloqueado!' : 'Recarga aplicada com sucesso!'}
                </h3>
                <p className="text-muted-foreground mt-2">
                  Os BBs foram adicionados e seu chatbot está <span className="text-green-500 font-semibold">ativo</span>.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="codigo">Código de Recarga</Label>
                  <Input
                    id="codigo"
                    placeholder="Ex: REC-ABC12345"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                    className="font-mono text-lg tracking-wider"
                    maxLength={20}
                  />
                  <p className="text-xs text-muted-foreground">
                    Insira o código de recarga fornecido pelo administrador
                  </p>
                </div>

                <Button
                  onClick={handleApplyCode}
                  disabled={applying || !codigo.trim()}
                  className="w-full gap-2"
                  size="lg"
                >
                  {applying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Aplicando...
                    </>
                  ) : (
                    <>
                      <Coins className="w-4 h-4" />
                      Aplicar Código
                    </>
                  )}
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="plans" className="mt-4">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {planos.map((plano) => (
                  <Card key={plano.id} className="relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-primary/10 rounded-bl-full" />
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">{plano.nome}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="text-2xl font-bold text-primary">
                        {plano.bbs_incluidos.toLocaleString()} BBs
                      </div>
                      <div className="text-lg font-semibold">
                        {formatCurrency(plano.preco_kz)}
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {plano.custo_por_bb} Kz/BB
                      </Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
            <p className="text-sm text-muted-foreground text-center mt-4">
              Para adquirir um plano de recarga, contacte o administrador.
            </p>
          </TabsContent>

          <TabsContent value="history" className="mt-4">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : historico.length > 0 ? (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {historico.map((item) => (
                  <div 
                    key={item.id} 
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border"
                  >
                    <div>
                      <span className="font-medium text-sm text-foreground">
                        +{item.bbs_adicionados.toLocaleString()} BBs
                      </span>
                      <p className="text-xs text-muted-foreground">
                        {new Date(item.criado_em).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className="text-xs">
                        {item.tipo === 'recarga' ? 'Recarga' : 'Pacote Inicial'}
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-1">
                        {item.saldo_anterior.toLocaleString()} → {item.saldo_novo.toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                Nenhuma recarga registrada
              </p>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
