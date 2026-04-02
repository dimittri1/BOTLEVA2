import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Calendar,
  Download,
  FileText,
  RefreshCw,
  Loader2,
  ChevronRight,
  History,
  Sparkles,
  MessageSquare,
  Coins,
  TrendingUp,
  Clock,
  CheckCircle2
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';
import { downloadSummaryHTML } from '@/utils/htmlExport';

interface MonthlySummary {
  id: string;
  mes: number;
  ano: number;
  resumo: string;
  total_conversas: number;
  total_mensagens: number;
  total_bbs_consumidos: number;
  temas_principais: string[];
  criado_em: string;
}

interface MonthlySummarySectionProps {
  chatbotId: string;
  chatbotName: string;
  autoGeneratePreviousMonth?: boolean;
}

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export default function MonthlySummarySection({ 
  chatbotId, 
  chatbotName,
  autoGeneratePreviousMonth = true 
}: MonthlySummarySectionProps) {
  const [summaries, setSummaries] = useState<MonthlySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedSummary, setSelectedSummary] = useState<MonthlySummary | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [autoGenerating, setAutoGenerating] = useState(false);

  useEffect(() => {
    if (chatbotId) {
      fetchSummariesWithAutoGenerate();
    }
  }, [chatbotId]);

  // Check if previous month summary exists and auto-generate if not
  const fetchSummariesWithAutoGenerate = async () => {
    try {
      setLoading(true);
       const { data, error } = await supabase
         .from('chatbot_resumos_mensais')
         .select('*')
         .eq('chatbot_id', chatbotId)
         .order('ano', { ascending: false })
         .order('mes', { ascending: false })
         .order('criado_em', { ascending: false });

      if (error) throw error;
      setSummaries(data || []);

      // Check if previous month summary exists
      if (autoGeneratePreviousMonth) {
        const now = new Date();
        const prevMonth = now.getMonth(); // 0-based, so current month - 1
        const prevYear = prevMonth === 0 ? now.getFullYear() - 1 : now.getFullYear();
        const actualPrevMonth = prevMonth === 0 ? 12 : prevMonth;

        const existingSummary = (data || []).find(
          s => s.mes === actualPrevMonth && s.ano === prevYear
        );

        // If previous month summary doesn't exist, generate it
        if (!existingSummary) {
          setAutoGenerating(true);
          await generateSummaryForMonth(actualPrevMonth, prevYear, false, false);
          setAutoGenerating(false);
        }
      }
    } catch (error) {
      console.error('Erro ao buscar resumos:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateSummaryForMonth = async (
    mes: number,
    ano: number,
    showToast = true,
    forceRegenerate = false
  ) => {
    try {
      const { data, error } = await supabase.functions.invoke('generate-monthly-summary', {
        body: {
          chatbotId,
          mes,
          ano,
          forceRegenerate,
        },
      });

      if (error) throw error;

      if (!data?.summary) {
        if (showToast) {
          toast.error(data?.message || 'Não foi possível gerar o resumo mensal');
        }
        return;
      }

      // Refresh the list
       const { data: newData, error: listError } = await supabase
         .from('chatbot_resumos_mensais')
         .select('*')
         .eq('chatbot_id', chatbotId)
         .order('ano', { ascending: false })
         .order('mes', { ascending: false })
         .order('criado_em', { ascending: false });

      if (listError) {
        console.error('Erro ao listar resumos após gerar:', listError);
        if (showToast) toast.error('Resumo gerado, mas falhou ao listar.');
        return;
      }

      setSummaries(newData || []);

       if (showToast) {
         toast.success(
           forceRegenerate
             ? `Novo resumo de ${MESES[mes - 1]} ${ano} gerado!`
             : `Resumo de ${MESES[mes - 1]} ${ano} gerado!`,
         );
       }
    } catch (error) {
      console.error('Erro ao gerar resumo:', error);
      if (showToast) {
        toast.error('Erro ao gerar resumo mensal');
      }
    }
  };

  const generateCurrentMonthSummary = async () => {
    try {
      setGenerating(true);
      const now = new Date();
      await generateSummaryForMonth(now.getMonth() + 1, now.getFullYear(), true, true);
    } finally {
      setGenerating(false);
    }
  };

  const openSummaryDetail = (summary: MonthlySummary) => {
    setSelectedSummary(summary);
    setDetailOpen(true);
  };

   const downloadSummary = (summary: MonthlySummary) => {
     const monthYear = `${MESES[summary.mes - 1]} ${summary.ano}`;
     const generationStamp = format(new Date(summary.criado_em), 'yyyyMMdd-HHmmss');
     const dateLabel = `${summary.mes.toString().padStart(2, '0')}-${summary.ano}-${generationStamp}`;
     
    // Create enhanced HTML content
    const enhancedContent = `
${summary.resumo}

---
Estatísticas do Mês:
• Total de Conversas: ${summary.total_conversas}
• Total de Mensagens: ${summary.total_mensagens}
• BBs Consumidos: ${summary.total_bbs_consumidos.toFixed(2)}
${summary.temas_principais?.length > 0 ? `\nTemas Principais:\n${summary.temas_principais.map(t => `• ${t}`).join('\n')}` : ''}
    `.trim();
    
    downloadSummaryHTML(
      chatbotName,
      dateLabel,
      enhancedContent,
      `Resumo Mensal - ${monthYear}`
    );
    toast.success('Resumo exportado com sucesso!');
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <History className="w-4 h-4 text-primary" />
            Resumos Mensais
            {autoGenerating && (
              <Badge variant="secondary" className="text-xs gap-1">
                <Sparkles className="w-3 h-3 animate-pulse" />
                Gerando...
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                Resumos Mensais
                 {summaries.length > 0 && (
                   <Badge variant="secondary" className="text-xs">
                     {summaries.length} resumos
                   </Badge>
                 )}
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                Resumos automáticos gerados ao final de cada mês
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={generateCurrentMonthSummary}
              disabled={generating}
              className="h-8"
            >
              {generating ? (
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3 mr-1" />
              )}
              Gerar Mês Atual
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {summaries.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="text-sm font-medium">Nenhum resumo mensal ainda</p>
              <p className="text-xs mt-1 max-w-xs mx-auto">
                Os resumos são gerados automaticamente ao final de cada mês.
                Você também pode gerar manualmente clicando no botão acima.
              </p>
            </div>
          ) : (
            <ScrollArea className="max-h-[350px]">
              <div className="space-y-2">
                {summaries.map((summary, index) => (
                  <Card
                    key={summary.id}
                    className={`cursor-pointer transition-all hover:shadow-md hover:border-primary/50 ${
                      index === 0 ? 'border-primary/30 bg-primary/5' : ''
                    }`}
                    onClick={() => openSummaryDetail(summary)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                            index === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted'
                          }`}>
                            <Calendar className="w-6 h-6" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold">
                                {MESES[summary.mes - 1]} {summary.ano}
                              </p>
                              {index === 0 && (
                                <Badge className="text-xs bg-primary/20 text-primary border-0">
                                  Mais recente
                                </Badge>
                              )}
                            </div>
                             <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1">
                               <span className="flex items-center gap-1">
                                 <MessageSquare className="w-3 h-3" />
                                 {summary.total_conversas} conversas
                               </span>
                               <span className="flex items-center gap-1">
                                 <TrendingUp className="w-3 h-3" />
                                 {summary.total_mensagens} msgs
                               </span>
                               <span className="flex items-center gap-1">
                                 <Coins className="w-3 h-3 text-amber-500" />
                                 {summary.total_bbs_consumidos.toFixed(1)} BBs
                               </span>
                             </div>
                             <div className="flex items-center gap-1 text-[11px] text-muted-foreground mt-1">
                               <Clock className="w-3 h-3" />
                               Gerado em {format(new Date(summary.criado_em), "dd/MM/yyyy 'às' HH:mm", { locale: pt })}
                             </div>
                            {/* Topics preview */}
                            {summary.temas_principais && summary.temas_principais.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {summary.temas_principais.slice(0, 3).map((tema, i) => (
                                  <Badge key={i} variant="outline" className="text-xs py-0 h-5">
                                    {tema}
                                  </Badge>
                                ))}
                                {summary.temas_principais.length > 3 && (
                                  <Badge variant="secondary" className="text-xs py-0 h-5">
                                    +{summary.temas_principais.length - 3}
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9"
                            onClick={(e) => {
                              e.stopPropagation();
                              downloadSummary(summary);
                            }}
                            title="Baixar HTML"
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                          <ChevronRight className="w-5 h-5 text-muted-foreground" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Summary Detail Dialog */}
       <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
         <DialogContent className="max-w-2xl h-[85vh] flex flex-col overflow-hidden">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              Resumo de {selectedSummary ? `${MESES[selectedSummary.mes - 1]} ${selectedSummary.ano}` : ''}
            </DialogTitle>
          </DialogHeader>
          
          {selectedSummary && (
            <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-3 flex-shrink-0">
                <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
                  <CardContent className="p-4 text-center">
                    <MessageSquare className="w-5 h-5 text-primary mx-auto mb-1" />
                    <p className="text-2xl font-bold text-primary">{selectedSummary.total_conversas}</p>
                    <p className="text-xs text-muted-foreground">Conversas</p>
                  </CardContent>
                </Card>
                <Card className="bg-muted/50">
                  <CardContent className="p-4 text-center">
                    <TrendingUp className="w-5 h-5 mx-auto mb-1" />
                    <p className="text-2xl font-bold">{selectedSummary.total_mensagens}</p>
                    <p className="text-xs text-muted-foreground">Mensagens</p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-amber-500/10 to-amber-500/5 border-amber-500/20">
                  <CardContent className="p-4 text-center">
                    <Coins className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-amber-600">{selectedSummary.total_bbs_consumidos.toFixed(1)}</p>
                    <p className="text-xs text-muted-foreground">BBs Consumidos</p>
                  </CardContent>
                </Card>
              </div>

              {/* Topics */}
              {selectedSummary.temas_principais && selectedSummary.temas_principais.length > 0 && (
                <div className="flex-shrink-0">
                  <p className="text-sm font-medium mb-2 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-primary" />
                    Temas Principais do Mês
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedSummary.temas_principais.map((tema, i) => (
                      <Badge 
                        key={i} 
                        variant="outline"
                        className="bg-primary/10 text-primary border-primary/20 py-1"
                      >
                        {tema}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Summary Text */}
              <div className="flex-1 min-h-0 overflow-hidden">
                <p className="text-sm font-medium mb-2">Resumo Executivo:</p>
                 <ScrollArea className="h-full">
                   <div className="bg-muted/30 rounded-lg p-4 border">
                     <p className="text-sm leading-relaxed whitespace-pre-wrap">
                       {selectedSummary.resumo}
                     </p>
                   </div>
                 </ScrollArea>
              </div>

              {/* Actions */}
              <div className="flex justify-between items-center pt-3 border-t flex-shrink-0">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  Gerado em {format(new Date(selectedSummary.criado_em), "dd/MM/yyyy 'às' HH:mm", { locale: pt })}
                </div>
                <Button onClick={() => downloadSummary(selectedSummary)}>
                  <Download className="w-4 h-4 mr-2" />
                  Baixar HTML
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
