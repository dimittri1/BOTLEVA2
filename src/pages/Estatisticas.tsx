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
  BarChart3, 
  Users, 
  Bot, 
  MessageSquare,
  Coins,
  RefreshCw,
  Calendar,
  TrendingUp,
  AlertTriangle,
  Activity
} from 'lucide-react';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Stats {
  totalUsers: number;
  totalChatbots: number;
  activeChatbots: number;
  totalConversations: number;
  totalBbsConsumed: number;
  blockedChatbots: number;
  activeToday: number;
}

interface ChatbotConsumption {
  id: string;
  nome: string;
  usuario: { nome: string; email: string };
  pacote: { nome: string; tipo: string } | null;
  saldo_bbs: number;
  bbs_consumidos: number;
  bloqueado: boolean;
  ultimo_consumo: string | null;
}

interface UserConsumption {
  id: string;
  nome: string;
  email: string;
  chatbots_count: number;
  total_bbs_consumed: number;
}

export default function Estatisticas() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    totalChatbots: 0,
    activeChatbots: 0,
    totalConversations: 0,
    totalBbsConsumed: 0,
    blockedChatbots: 0,
    activeToday: 0
  });
  
  const [chatbotConsumption, setChatbotConsumption] = useState<ChatbotConsumption[]>([]);
  const [userConsumption, setUserConsumption] = useState<UserConsumption[]>([]);
  const [lowBalanceChatbots, setLowBalanceChatbots] = useState<ChatbotConsumption[]>([]);
  
  // Filters
  const [dateRange, setDateRange] = useState('7');
  const [selectedUser, setSelectedUser] = useState('all');
  const [selectedPackage, setSelectedPackage] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  
  // Filter options
  const [users, setUsers] = useState<{ id: string; nome: string }[]>([]);
  const [packages, setPackages] = useState<{ id: string; nome: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; nome: string }[]>([]);

  useEffect(() => {
    if (user?.tipo === 'admin') {
      fetchData();
      fetchFilterOptions();
    }
  }, [user]);

  useEffect(() => {
    if (user?.tipo === 'admin') {
      fetchChatbotConsumption();
    }
  }, [dateRange, selectedUser, selectedPackage, selectedCategory]);

  const fetchFilterOptions = async () => {
    try {
      if (user?.id) {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      }

      const [usersRes, packagesRes, categoriesRes] = await Promise.all([
        supabase.from('usuarios').select('id, nome').order('nome'),
        supabase.from('pacotes').select('id, nome').eq('ativo', true).order('nome'),
        supabase.from('categorias').select('id, nome').order('nome')
      ]);

      setUsers(usersRes.data || []);
      setPackages(packagesRes.data || []);
      setCategories(categoriesRes.data || []);
    } catch (error) {
      console.error('Error fetching filter options:', error);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (user?.id) {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      }

      // Fetch basic stats
      const [usersRes, chatbotsRes, logsRes] = await Promise.all([
        supabase.from('usuarios').select('*', { count: 'exact', head: true }),
        supabase.from('chatbots').select('id, bloqueado, saldo_bbs, bbs_consumidos'),
        supabase.from('logs_chatbot').select('*', { count: 'exact', head: true })
      ]);

      const chatbots = chatbotsRes.data || [];
      const blockedCount = chatbots.filter(c => c.bloqueado).length;
      const totalBbs = chatbots.reduce((sum, c) => sum + (c.bbs_consumidos || 0), 0);

      // Get today's active chatbots
      const today = new Date().toISOString().split('T')[0];
      const { count: activeTodayCount } = await supabase
        .from('logs_chatbot')
        .select('chatbot_id', { count: 'exact', head: true })
        .gte('criado_em', today);

      setStats({
        totalUsers: usersRes.count || 0,
        totalChatbots: chatbots.length,
        activeChatbots: chatbots.filter(c => !c.bloqueado).length,
        totalConversations: logsRes.count || 0,
        totalBbsConsumed: totalBbs,
        blockedChatbots: blockedCount,
        activeToday: activeTodayCount || 0
      });

      await fetchChatbotConsumption();
      await fetchUserConsumption();
      await fetchLowBalanceChatbots();
    } catch (error: any) {
      console.error('Error fetching stats:', error);
      toast({
        title: "Erro",
        description: "Erro ao carregar estatísticas",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchChatbotConsumption = async () => {
    try {
      let query = supabase
        .from('chatbots')
        .select(`
          id,
          nome,
          saldo_bbs,
          bbs_consumidos,
          bloqueado,
          ultimo_consumo,
          pacote_id,
          categoria_id,
          usuario_id,
          pacote:pacotes(nome, tipo),
          usuario:usuarios(nome, email)
        `)
        .order('bbs_consumidos', { ascending: false });

      if (selectedUser !== 'all') {
        query = query.eq('usuario_id', selectedUser);
      }
      if (selectedPackage !== 'all') {
        query = query.eq('pacote_id', selectedPackage);
      }
      if (selectedCategory !== 'all') {
        query = query.eq('categoria_id', selectedCategory);
      }

      const { data, error } = await query.limit(50);

      if (error) throw error;
      setChatbotConsumption(data as any[] || []);
    } catch (error) {
      console.error('Error fetching chatbot consumption:', error);
    }
  };

  const fetchUserConsumption = async () => {
    try {
      const { data: usersData, error: usersError } = await supabase
        .from('usuarios')
        .select('id, nome, email');

      if (usersError) throw usersError;

      const { data: chatbotsData, error: chatbotsError } = await supabase
        .from('chatbots')
        .select('usuario_id, bbs_consumidos');

      if (chatbotsError) throw chatbotsError;

      // Aggregate consumption by user
      const userStats = (usersData || []).map(user => {
        const userChatbots = (chatbotsData || []).filter(c => c.usuario_id === user.id);
        return {
          id: user.id,
          nome: user.nome,
          email: user.email,
          chatbots_count: userChatbots.length,
          total_bbs_consumed: userChatbots.reduce((sum, c) => sum + (c.bbs_consumidos || 0), 0)
        };
      }).sort((a, b) => b.total_bbs_consumed - a.total_bbs_consumed);

      setUserConsumption(userStats);
    } catch (error) {
      console.error('Error fetching user consumption:', error);
    }
  };

  const fetchLowBalanceChatbots = async () => {
    try {
      const { data, error } = await supabase
        .from('chatbots')
        .select(`
          id,
          nome,
          saldo_bbs,
          bbs_consumidos,
          bloqueado,
          ultimo_consumo,
          pacote:pacotes(nome, tipo, bbs_incluidos),
          usuario:usuarios(nome, email)
        `)
        .or('saldo_bbs.lt.500,bloqueado.eq.true')
        .order('saldo_bbs', { ascending: true })
        .limit(20);

      if (error) throw error;
      setLowBalanceChatbots(data as any[] || []);
    } catch (error) {
      console.error('Error fetching low balance chatbots:', error);
    }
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
            <BarChart3 className="w-6 h-6 text-primary" />
            Estatísticas
          </h1>
          <p className="text-muted-foreground">
            Visão completa do consumo e atividade da plataforma
          </p>
        </div>
        <Button variant="outline" onClick={fetchData} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Users className="w-6 h-6 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalUsers}</p>
                <p className="text-sm text-muted-foreground">Usuários Registrados</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Bot className="w-6 h-6 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.activeChatbots}</p>
                <p className="text-sm text-muted-foreground">Chatbots Ativos</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <MessageSquare className="w-6 h-6 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalConversations.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">Conversas Totais</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-500/10">
                <Activity className="w-6 h-6 text-yellow-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.activeToday}</p>
                <p className="text-sm text-muted-foreground">Ativos Hoje</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total BBs Consumidos</p>
                <p className="text-2xl font-bold">{stats.totalBbsConsumed.toFixed(2)}</p>
              </div>
              <Coins className="w-8 h-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Chatbots Bloqueados</p>
                <p className="text-2xl font-bold text-destructive">{stats.blockedChatbots}</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-destructive" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Chatbots</p>
                <p className="text-2xl font-bold">{stats.totalChatbots}</p>
              </div>
              <Bot className="w-8 h-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Período</Label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Últimos 7 dias</SelectItem>
                  <SelectItem value="30">Últimos 30 dias</SelectItem>
                  <SelectItem value="90">Últimos 90 dias</SelectItem>
                  <SelectItem value="365">Último ano</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Usuário</Label>
              <Select value={selectedUser} onValueChange={setSelectedUser}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os usuários</SelectItem>
                  {users.map(u => (
                    <SelectItem key={u.id} value={u.id}>{u.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Pacote</Label>
              <Select value={selectedPackage} onValueChange={setSelectedPackage}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os pacotes</SelectItem>
                  {packages.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as categorias</SelectItem>
                  {categories.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Consumption by Chatbot */}
      <Card>
        <CardHeader>
          <CardTitle>Consumo por Chatbot</CardTitle>
          <CardDescription>Ordenado por maior consumo de BBs</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Chatbot</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Pacote</TableHead>
                <TableHead className="text-right">BBs Consumidos</TableHead>
                <TableHead className="text-right">Saldo</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {chatbotConsumption.map(chatbot => (
                <TableRow key={chatbot.id}>
                  <TableCell className="font-medium">{chatbot.nome}</TableCell>
                  <TableCell>
                    <div>
                      <p className="text-sm">{chatbot.usuario?.nome}</p>
                      <p className="text-xs text-muted-foreground">{chatbot.usuario?.email}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    {chatbot.pacote ? (
                      <Badge variant="outline">{chatbot.pacote.nome}</Badge>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {(chatbot.bbs_consumidos || 0).toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {(chatbot.saldo_bbs || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    {chatbot.bloqueado ? (
                      <Badge variant="destructive">Bloqueado</Badge>
                    ) : (
                      <Badge variant="outline" className="bg-green-500/10 text-green-500">Ativo</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {chatbotConsumption.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Nenhum chatbot encontrado com os filtros selecionados
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Consumption by User */}
      <Card>
        <CardHeader>
          <CardTitle>Consumo por Usuário</CardTitle>
          <CardDescription>Agregado de todos os chatbots por usuário</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-right">Chatbots</TableHead>
                <TableHead className="text-right">Total BBs Consumidos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {userConsumption.slice(0, 20).map(user => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.nome}</TableCell>
                  <TableCell className="text-muted-foreground">{user.email}</TableCell>
                  <TableCell className="text-right">{user.chatbots_count}</TableCell>
                  <TableCell className="text-right font-mono">
                    {user.total_bbs_consumed.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Low Balance Alerts */}
      <Card className="border-yellow-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-yellow-600">
            <AlertTriangle className="w-5 h-5" />
            Alertas de Saldo Baixo
          </CardTitle>
          <CardDescription>Chatbots com saldo abaixo de 500 BBs ou bloqueados</CardDescription>
        </CardHeader>
        <CardContent>
          {lowBalanceChatbots.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Chatbot</TableHead>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Pacote</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowBalanceChatbots.map(chatbot => (
                  <TableRow key={chatbot.id}>
                    <TableCell className="font-medium">{chatbot.nome}</TableCell>
                    <TableCell>
                      <div>
                        <p className="text-sm">{chatbot.usuario?.nome}</p>
                        <p className="text-xs text-muted-foreground">{chatbot.usuario?.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      {chatbot.pacote ? (
                        <Badge variant="outline">{chatbot.pacote.nome}</Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      <span className={chatbot.saldo_bbs < 100 ? 'text-destructive font-bold' : 'text-yellow-600'}>
                        {(chatbot.saldo_bbs || 0).toLocaleString()}
                      </span>
                    </TableCell>
                    <TableCell>
                      {chatbot.bloqueado ? (
                        <Badge variant="destructive">Bloqueado</Badge>
                      ) : (
                        <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                          Saldo Baixo
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-center text-muted-foreground py-8">
              Nenhum chatbot com saldo baixo no momento
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
