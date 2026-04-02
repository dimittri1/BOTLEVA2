import { useState, useEffect } from 'react';
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RefreshCw, Download, CheckCircle, XCircle, AlertTriangle, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { pt } from "date-fns/locale";
import DOMPurify from 'dompurify';

interface N8nLogsProps {
  chatbotId: string;
  chatbotName: string;
}

export default function N8nLogs({ chatbotId, chatbotName }: N8nLogsProps) {
  const [logs, setLogs] = useState<any[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  useEffect(() => {
    if (chatbotId) {
      fetchN8nLogs();
    }
  }, [chatbotId]);

  useEffect(() => {
    let filtered = [...logs];

    if (searchTerm) {
      filtered = filtered.filter(log => 
        log.mensagem?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.resposta_texto?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.erro?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.dominio?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      if (statusFilter === 'success') {
        filtered = filtered.filter(log => log.sucesso === true);
      } else if (statusFilter === 'error') {
        filtered = filtered.filter(log => log.sucesso === false && !log.fallback_ativado);
      } else if (statusFilter === 'fallback') {
        filtered = filtered.filter(log => log.fallback_ativado === true);
      }
    }

    if (dateFilter) {
      filtered = filtered.filter(log => 
        log.criado_em?.startsWith(dateFilter)
      );
    }

    setFilteredLogs(filtered);
  }, [logs, searchTerm, statusFilter, dateFilter]);

  const fetchN8nLogs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('logs_n8n')
        .select('*')
        .eq('chatbot_id', chatbotId)
        .order('criado_em', { ascending: false })
        .limit(500);

      if (error) throw error;
      
      setLogs(data || []);
    } catch (error) {
      console.error('Erro ao buscar logs do n8n:', error);
      toast.error('Erro ao carregar logs do n8n');
    } finally {
      setLoading(false);
    }
  };

  const exportN8nLogs = () => {
    if (filteredLogs.length === 0) {
      toast.error('Nenhum dado para exportar');
      return;
    }

    const csvData = [
      ['Data/Hora', 'Mensagem', 'Status HTTP', 'Sucesso', 'Fallback', 'Resposta', 'Erro', 'Latência (ms)', 'Domínio', 'Sessão ID'],
      ...filteredLogs.map(log => [
        format(new Date(log.criado_em), 'dd/MM/yyyy HH:mm:ss', { locale: pt }),
        log.mensagem || '',
        log.status_http || 'N/A',
        log.sucesso ? 'Sim' : 'Não',
        log.fallback_ativado ? 'Sim' : 'Não',
        log.resposta_texto || '',
        log.erro || '',
        log.latencia_ms || 0,
        log.dominio || '',
        log.sessao_id || ''
      ])
    ];

    const csvContent = csvData.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `logs-n8n-${chatbotName}-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast.success('Logs do n8n exportados com sucesso!');
  };

  const getStatusBadge = (log: any) => {
    if (log.sucesso) {
      return (
        <Badge variant="default" className="bg-green-600 hover:bg-green-700">
          <CheckCircle className="h-3 w-3 mr-1" />
          Sucesso
        </Badge>
      );
    } else if (log.fallback_ativado) {
      return (
        <Badge variant="secondary" className="bg-yellow-600 hover:bg-yellow-700">
          <AlertTriangle className="h-3 w-3 mr-1" />
          Fallback
        </Badge>
      );
    } else {
      return (
        <Badge variant="destructive">
          <XCircle className="h-3 w-3 mr-1" />
          Erro
        </Badge>
      );
    }
  };

  const toggleRowExpansion = (logId: string) => {
    setExpandedRow(expandedRow === logId ? null : logId);
  };

  const sanitizeAndRenderResponse = (text: string) => {
    if (!text) return 'N/A';
    const cleaned = DOMPurify.sanitize(text);
    return <div dangerouslySetInnerHTML={{ __html: cleaned }} className="text-sm" />;
  };

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar logs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8"
          />
        </div>

        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          placeholder="Filtrar por data"
        />

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger>
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os Status</SelectItem>
            <SelectItem value="success">Sucesso</SelectItem>
            <SelectItem value="error">Erro</SelectItem>
            <SelectItem value="fallback">Fallback Ativo</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex gap-2">
          <Button onClick={fetchN8nLogs} variant="outline" disabled={loading} className="flex-1">
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
          <Button onClick={exportN8nLogs} variant="outline" className="flex-1">
            <Download className="h-4 w-4 mr-2" />
            Exportar
          </Button>
        </div>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-sm text-muted-foreground">Total de Chamadas</div>
          <div className="text-2xl font-bold">{filteredLogs.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-sm text-muted-foreground">Sucessos</div>
          <div className="text-2xl font-bold text-green-600">
            {filteredLogs.filter(log => log.sucesso).length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-sm text-muted-foreground">Erros</div>
          <div className="text-2xl font-bold text-red-600">
            {filteredLogs.filter(log => !log.sucesso && !log.fallback_ativado).length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-sm text-muted-foreground">Fallbacks</div>
          <div className="text-2xl font-bold text-yellow-600">
            {filteredLogs.filter(log => log.fallback_ativado).length}
          </div>
        </Card>
      </div>

      {/* Tabela de Logs */}
      <Card>
        <ScrollArea className="h-[600px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]"></TableHead>
                <TableHead className="w-[150px]">Data/Hora</TableHead>
                <TableHead className="w-[120px]">Status</TableHead>
                <TableHead className="w-[100px]">HTTP</TableHead>
                <TableHead className="w-[100px]">Latência</TableHead>
                <TableHead>Mensagem</TableHead>
                <TableHead className="w-[120px]">Domínio</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                    <p>Carregando logs do n8n...</p>
                  </TableCell>
                </TableRow>
              ) : filteredLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <p className="text-muted-foreground">Nenhum log do n8n encontrado</p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredLogs.map((log) => (
                  <>
                    <TableRow 
                      key={log.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => toggleRowExpansion(log.id)}
                    >
                      <TableCell>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                          {expandedRow === log.id ? '▼' : '▶'}
                        </Button>
                      </TableCell>
                      <TableCell className="text-xs">
                        {format(new Date(log.criado_em), 'dd/MM/yy HH:mm:ss', { locale: pt })}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(log)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={log.status_http && log.status_http >= 200 && log.status_http < 300 ? "default" : "destructive"}>
                          {log.status_http || 'N/A'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center text-sm">
                        {log.latencia_ms ? `${log.latencia_ms}ms` : 'N/A'}
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="truncate" title={log.mensagem}>
                          {log.mensagem || 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        <Badge variant="outline">{log.dominio || 'app-interno'}</Badge>
                      </TableCell>
                    </TableRow>
                    
                    {/* Detalhes expandidos */}
                    {expandedRow === log.id && (
                      <TableRow>
                        <TableCell colSpan={7} className="bg-muted/20">
                          <div className="p-4 space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <div className="text-sm font-semibold mb-1">Mensagem Enviada:</div>
                                <div className="text-sm bg-background p-2 rounded border">
                                  {log.mensagem || 'N/A'}
                                </div>
                              </div>
                              
                              <div>
                                <div className="text-sm font-semibold mb-1">Sessão ID:</div>
                                <div className="text-sm bg-background p-2 rounded border font-mono">
                                  {log.sessao_id || 'N/A'}
                                </div>
                              </div>
                            </div>

                            {log.sucesso && log.resposta_texto && (
                              <div>
                                <div className="text-sm font-semibold mb-1">Resposta do n8n:</div>
                                <div className="text-sm bg-background p-3 rounded border max-h-48 overflow-y-auto">
                                  {sanitizeAndRenderResponse(log.resposta_texto)}
                                </div>
                              </div>
                            )}

                            {log.resposta_json && (
                              <div>
                                <div className="text-sm font-semibold mb-1">JSON Resposta:</div>
                                <pre className="text-xs bg-background p-3 rounded border max-h-48 overflow-auto">
                                  {JSON.stringify(log.resposta_json, null, 2)}
                                </pre>
                              </div>
                            )}

                            {log.erro && (
                              <div>
                                <div className="text-sm font-semibold mb-1 text-destructive">Erro:</div>
                                <div className="text-sm bg-destructive/10 text-destructive p-3 rounded border border-destructive">
                                  {log.erro}
                                </div>
                              </div>
                            )}

                            {log.payload && (
                              <div>
                                <div className="text-sm font-semibold mb-1">Payload Enviado:</div>
                                <pre className="text-xs bg-background p-3 rounded border max-h-48 overflow-auto">
                                  {JSON.stringify(log.payload, null, 2)}
                                </pre>
                              </div>
                            )}

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t">
                              <div>
                                <div className="text-xs text-muted-foreground">URL Página</div>
                                <div className="text-sm font-mono truncate">{log.url_pagina || 'N/A'}</div>
                              </div>
                              <div>
                                <div className="text-xs text-muted-foreground">User Agent</div>
                                <div className="text-sm font-mono truncate">{log.user_agent || 'N/A'}</div>
                              </div>
                              <div>
                                <div className="text-xs text-muted-foreground">IP Address</div>
                                <div className="text-sm font-mono">{log.ip_address || 'N/A'}</div>
                              </div>
                              <div>
                                <div className="text-xs text-muted-foreground">Fallback Ativado</div>
                                <div className="text-sm font-semibold">
                                  {log.fallback_ativado ? (
                                    <span className="text-yellow-600">Sim - Claude usada</span>
                                  ) : (
                                    <span className="text-green-600">Não</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </Card>
    </div>
  );
}
