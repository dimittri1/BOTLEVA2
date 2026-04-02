import { AlertTriangle, Coins, Bot, BarChart3 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';

interface AlertChatbot {
  id: string;
  nome: string;
  icone_url?: string;
  saldo_bbs: number;
  bbs_consumidos: number;
  bloqueado: boolean;
  pacote?: {
    tipo: string;
    nome: string;
    bbs_incluidos: number;
  };
}

interface AlertasModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chatbots: AlertChatbot[];
  onRecharge: (chatbot: AlertChatbot) => void;
  onStats: (chatbot: AlertChatbot) => void;
}

export default function AlertasModal({
  open,
  onOpenChange,
  chatbots,
  onRecharge,
  onStats,
}: AlertasModalProps) {
  const formatBBs = (bbs: number) => {
    if (bbs >= 1000000) return `${(bbs / 1000000).toFixed(1)}M`;
    if (bbs >= 1000) return `${(bbs / 1000).toFixed(1)}K`;
    return bbs.toFixed(bbs % 1 !== 0 ? 2 : 0);
  };

  const getBadge = (chatbot: AlertChatbot) => {
    if (chatbot.bloqueado) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="w-3 h-3" /> Bloqueado
        </Badge>
      );
    }

    if (chatbot.saldo_bbs <= 0) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="w-3 h-3" /> Sem saldo
        </Badge>
      );
    }

    return (
      <Badge variant="secondary" className="gap-1">
        <AlertTriangle className="w-3 h-3" /> Saldo baixo
      </Badge>
    );
  };

  const sortedChatbots = [...chatbots].sort((a, b) => {
    if (a.bloqueado && !b.bloqueado) return -1;
    if (!a.bloqueado && b.bloqueado) return 1;
    return a.saldo_bbs - b.saldo_bbs;
  });

  const blockedCount = chatbots.filter((c) => c.bloqueado).length;
  const zeroCount = chatbots.filter((c) => !c.bloqueado && c.saldo_bbs <= 0).length;
  const lowCount = chatbots.filter((c) => !c.bloqueado && c.saldo_bbs > 0 && c.saldo_bbs < 500).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="w-5 h-5" />
            Ver alertas de saldo
          </DialogTitle>
        </DialogHeader>

        {/* Resumo */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-destructive/10 border border-destructive/25 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-destructive">{blockedCount}</div>
            <div className="text-xs text-muted-foreground">Bloqueados</div>
          </div>
          <div className="bg-muted/50 border border-border rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-foreground">{zeroCount}</div>
            <div className="text-xs text-muted-foreground">Sem saldo</div>
          </div>
          <div className="bg-muted/50 border border-border rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-foreground">{lowCount}</div>
            <div className="text-xs text-muted-foreground">Saldo baixo</div>
          </div>
        </div>

        {sortedChatbots.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Bot className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p className="font-medium">Nenhum chatbot em alerta</p>
            <p className="text-sm">Todos os seus chatbots estão com saldo adequado.</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[50vh]">
            <div className="space-y-3">
              {sortedChatbots.map((chatbot) => {
                const totalBBs = chatbot.pacote?.bbs_incluidos || 5000;
                const progress = Math.max(0, Math.min(100, (chatbot.saldo_bbs / totalBBs) * 100));

                const containerClass = chatbot.bloqueado
                  ? 'border-destructive/40 bg-destructive/5'
                  : chatbot.saldo_bbs <= 0
                    ? 'border-border bg-muted/40'
                    : 'border-border bg-muted/30';

                const saldoClass = chatbot.saldo_bbs <= 0 || chatbot.bloqueado
                  ? 'text-destructive'
                  : 'text-foreground';

                return (
                  <div key={chatbot.id} className={`border rounded-lg p-4 ${containerClass}`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Avatar className="w-10 h-10 border-2 border-border">
                          <AvatarImage src={chatbot.icone_url} alt={chatbot.nome} />
                          <AvatarFallback className="bg-primary text-primary-foreground">
                            {chatbot.nome.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-medium truncate">{chatbot.nome}</h4>
                            {getBadge(chatbot)}
                          </div>

                          <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                            <Badge variant="outline" className="text-xs">
                              {chatbot.pacote?.nome || 'Starter'}
                            </Badge>
                            <span>•</span>
                            <span>
                              Saldo:{' '}
                              <strong className={saldoClass}>{formatBBs(chatbot.saldo_bbs)} BBs</strong>
                            </span>
                          </div>

                          <div className="mt-2">
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                              <span>Consumido: {formatBBs(chatbot.bbs_consumidos)} BBs</span>
                              <span>{progress.toFixed(0)}% restante</span>
                            </div>
                            <Progress
                              value={progress}
                              className="h-1.5"
                              indicatorClassName={chatbot.bloqueado || chatbot.saldo_bbs <= 0 ? 'bg-destructive' : 'bg-primary'}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => onRecharge(chatbot)}
                          className="gap-1 whitespace-nowrap"
                        >
                          <Coins className="w-3 h-3" />
                          Carregar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onStats(chatbot)}
                          className="gap-1 whitespace-nowrap"
                        >
                          <BarChart3 className="w-3 h-3" />
                          Estatísticas
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}

        <div className="flex justify-end pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
