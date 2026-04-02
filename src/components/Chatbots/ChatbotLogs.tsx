import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Search, Download, FileText, Calendar, User } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ChatbotLogsProps {
  isOpen: boolean;
  onClose: () => void;
  chatbot?: {
    id: string;
    nome: string;
  };
}

interface LogEntry {
  id: string;
  mensagem: string;
  resposta: string;
  criado_em: string;
  tokens: number;
  latencia_ms: number;
  modo: string;
  origem: 'app' | 'iframe';
  usuario?: {
    nome: string;
    email: string;
  };
}

export default function ChatbotLogs({ isOpen, onClose, chatbot }: ChatbotLogsProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [originFilter, setOriginFilter] = useState('');

  useEffect(() => {
    if (isOpen && chatbot) {
      fetchLogs();
    }
  }, [isOpen, chatbot, searchTerm, dateFilter, modeFilter, originFilter]);

  const fetchLogs = async () => {
    if (!chatbot) return;
    
    setLoading(true);
    try {
      let query = supabase
        .from('logs_chatbot')
        .select(`
          *,
          usuario:usuarios(nome, email)
        `)
        .eq('chatbot_id', chatbot.id)
        .order('criado_em', { ascending: false });

      // Aplicar filtros
      if (searchTerm) {
        query = query.or(`mensagem.ilike.%${searchTerm}%,resposta.ilike.%${searchTerm}%`);
      }

      if (dateFilter) {
        const filterDate = new Date(dateFilter);
        const nextDay = new Date(filterDate);
        nextDay.setDate(nextDay.getDate() + 1);
        
        query = query
          .gte('criado_em', filterDate.toISOString())
          .lt('criado_em', nextDay.toISOString());
      }

      if (modeFilter) {
        query = query.eq('modo', modeFilter);
      }

      if (originFilter) {
        query = query.eq('origem', originFilter as 'app' | 'iframe');
      }

      const { data, error } = await query.limit(100);

      if (error) throw error;

      setLogs(data || []);
    } catch (error) {
      console.error('Error fetching logs:', error);
      toast({
        title: "Erro",
        description: "Erro ao carregar logs",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportLogs = () => {
    if (logs.length === 0) {
      toast({
        title: "Aviso",
        description: "Não há logs para exportar",
        variant: "default",
      });
      return;
    }

    const csvContent = [
      // Header
      'Data,Usuário,Modo,Origem,Mensagem,Resposta,Tokens,Latência (ms)',
      // Data
      ...logs.map(log => [
        format(new Date(log.criado_em), 'dd/MM/yyyy HH:mm:ss', { locale: ptBR }),
        log.usuario?.nome || 'N/A',
        log.modo,
        log.origem,
        `"${log.mensagem.replace(/"/g, '""')}"`,
        `"${log.resposta?.replace(/"/g, '""') || 'N/A'}"`,
        log.tokens || 0,
        log.latencia_ms || 0
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `logs-${chatbot?.nome}-${format(new Date(), 'dd-MM-yyyy')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Sucesso",
      description: "Logs exportados com sucesso",
    });
  };

  const getOriginBadge = (origem: string) => {
    return origem === 'iframe' ? (
      <Badge variant="secondary">Iframe</Badge>
    ) : (
      <Badge variant="default">App</Badge>
    );
  };

  const getModeBadge = (modo: string) => {
    const variants = {
      inicio: 'default',
      conversa: 'secondary', 
      ajuda: 'outline'
    } as const;
    
    return (
      <Badge variant={variants[modo as keyof typeof variants] || 'default'}>
        {modo.charAt(0).toUpperCase() + modo.slice(1)}
      </Badge>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Logs do Chatbot: {chatbot?.nome}
          </DialogTitle>
          <DialogDescription>
            Histórico completo de conversas e interações do chatbot
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 flex flex-col space-y-4">
          {/* Filtros */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar mensagens..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8"
              />
            </div>
            
            <div>
              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                placeholder="Filtrar por data"
              />
            </div>

            <Select value={modeFilter || "all"} onValueChange={(value) => setModeFilter(value === "all" ? "" : value)}>
              <SelectTrigger>
                <SelectValue placeholder="Todos os modos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os modos</SelectItem>
                <SelectItem value="inicio">Início</SelectItem>
                <SelectItem value="conversa">Conversa</SelectItem>
                <SelectItem value="ajuda">Ajuda</SelectItem>
              </SelectContent>
            </Select>

            <Select value={originFilter || "all"} onValueChange={(value) => setOriginFilter(value === "all" ? "" : value)}>
              <SelectTrigger>
                <SelectValue placeholder="Todas as origens" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as origens</SelectItem>
                <SelectItem value="app">App</SelectItem>
                <SelectItem value="iframe">Iframe</SelectItem>
              </SelectContent>
            </Select>

            <Button onClick={exportLogs} variant="outline" className="gap-2">
              <Download className="w-4 h-4" />
              Exportar CSV
            </Button>
          </div>

          {/* Tabela de Logs */}
          <div className="flex-1 border rounded-lg">
            <ScrollArea className="h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[140px]">Data/Hora</TableHead>
                    <TableHead className="w-[120px]">Usuário</TableHead>
                    <TableHead className="w-[80px]">Modo</TableHead>
                    <TableHead className="w-[80px]">Origem</TableHead>
                    <TableHead>Mensagem</TableHead>
                    <TableHead>Resposta</TableHead>
                    <TableHead className="w-[80px]">Tokens</TableHead>
                    <TableHead className="w-[100px]">Latência</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8">
                        Carregando logs...
                      </TableCell>
                    </TableRow>
                  ) : logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8">
                        <div className="flex flex-col items-center gap-2">
                          <FileText className="w-8 h-8 text-muted-foreground" />
                          <p className="text-muted-foreground">Nenhum log encontrado</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="text-xs">
                          {format(new Date(log.criado_em), 'dd/MM/yy HH:mm', { locale: ptBR })}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div>
                            <div className="font-medium">{log.usuario?.nome || 'N/A'}</div>
                            <div className="text-muted-foreground">{log.usuario?.email || ''}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {getModeBadge(log.modo)}
                        </TableCell>
                        <TableCell>
                          {getOriginBadge(log.origem)}
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="truncate" title={log.mensagem}>
                            {log.mensagem}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="truncate" title={log.resposta || 'N/A'}>
                            {log.resposta || 'N/A'}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          {log.tokens || 0}
                        </TableCell>
                        <TableCell className="text-center">
                          {log.latencia_ms || 0}ms
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </div>

          {/* Stats */}
          {logs.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 border-t">
              <div className="text-center">
                <div className="text-2xl font-bold">{logs.length}</div>
                <div className="text-sm text-muted-foreground">Total de Logs</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {logs.reduce((sum, log) => sum + (log.tokens || 0), 0)}
                </div>
                <div className="text-sm text-muted-foreground">Total de Tokens</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {Math.round(logs.reduce((sum, log) => sum + (log.latencia_ms || 0), 0) / logs.length)}ms
                </div>
                <div className="text-sm text-muted-foreground">Latência Média</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {logs.filter(log => log.origem === 'iframe').length}
                </div>
                <div className="text-sm text-muted-foreground">Via Iframe</div>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}