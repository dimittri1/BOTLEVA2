import { useState, useEffect } from 'react';
import { Coins, AlertTriangle, Package, ChevronDown, RefreshCw, BarChart3, Star, Briefcase, Building2, CreditCard } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger 
} from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import RechargeModal from './RechargeModal';
import ChatbotStatsModal from './ChatbotStatsModal';

interface BBBalanceHeaderProps {
  onRechargeClick?: () => void;
}

interface ChatbotPackage {
  id: string;
  nome: string;
  pacote_id: string | null;
  pacote_nome: string;
  pacote_tipo: string;
  pacote_bbs_incluidos: number;
  saldo_bbs: number;
  bbs_consumidos: number;
  bloqueado: boolean;
  total_recargas: number;
  has_recharge: boolean;
}

interface PackageGroup {
  pacote_tipo: string;
  pacote_nome: string;
  pacote_bbs_incluidos: number;
  totalSaldo: number;
  totalConsumido: number;
  totalRecargas: number;
  chatbots: ChatbotPackage[];
}

export default function BBBalanceHeader({ onRechargeClick }: BBBalanceHeaderProps) {
  const { user } = useAuth();
  const [packages, setPackages] = useState<ChatbotPackage[]>([]);
  const [alertingChatbots, setAlertingChatbots] = useState(0);
  const [loading, setLoading] = useState(true);
  
  // Modais
  const [rechargeModalOpen, setRechargeModalOpen] = useState(false);
  const [rechargeChatbot, setRechargeChatbot] = useState<ChatbotPackage | null>(null);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [statsChatbot, setStatsChatbot] = useState<ChatbotPackage | null>(null);

  useEffect(() => {
    if (user?.id) {
      fetchUserPackages();
      const interval = setInterval(fetchUserPackages, 30000);
      return () => clearInterval(interval);
    }
  }, [user?.id]);

  const fetchUserPackages = async () => {
    if (!user?.id) return;
    
    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      
      const { data: chatbots, error } = await supabase
        .from('chatbots')
        .select(`
          id,
          nome,
          saldo_bbs,
          bbs_consumidos,
          bloqueado,
          pacote_id,
          pacote:pacotes(id, nome, tipo, bbs_incluidos)
        `)
        .eq('usuario_id', user.id)
        .order('nome');
      
      if (error) {
        console.error('Erro ao buscar pacotes:', error);
        return;
      }

      // CRÍTICO: Buscar consumo REAL e total de recargas de cada chatbot
      const packagesData: ChatbotPackage[] = await Promise.all(
        (chatbots || []).map(async (cb: any) => {
          let consumoReal = Number(cb.bbs_consumidos) || 0;
          
          try {
            const { data: statsData } = await supabase.rpc('get_chatbot_statistics', {
              p_chatbot_id: cb.id,
              p_user_id: user.id,
              p_start_date: null,
              p_end_date: null
            });
            
            if (statsData?.[0]?.total_bbs_consumidos !== undefined) {
              consumoReal = Number(statsData[0].total_bbs_consumidos) || 0;
            }
          } catch (err) {
            console.error(`Erro ao buscar stats do chatbot ${cb.id}:`, err);
          }
          
          // Buscar total de recargas
          let totalRecargas = 0;
          try {
            const { data: recargasData } = await supabase
              .from('historico_recargas')
              .select('bbs_adicionados')
              .eq('chatbot_id', cb.id);
            
            totalRecargas = (recargasData || []).reduce((sum, r) => sum + (Number(r.bbs_adicionados) || 0), 0);
          } catch (err) {
            console.error(`Erro ao buscar recargas do chatbot ${cb.id}:`, err);
          }

          // CRÍTICO: Calcular saldo como Total - Consumo para garantir sincronização
          const pacoteBBs = cb.pacote?.bbs_incluidos || 5000;
          const totalBBs = pacoteBBs + totalRecargas;
          // Saldo calculado = Total - Consumido (fonte única de verdade)
          const saldoCalculado = Math.max(0, totalBBs - consumoReal);
          
          return {
            id: cb.id,
            nome: cb.nome,
            pacote_id: cb.pacote?.id || null,
            pacote_nome: cb.pacote?.nome || 'Starter',
            pacote_tipo: cb.pacote?.tipo || 'starter',
            pacote_bbs_incluidos: pacoteBBs,
            saldo_bbs: saldoCalculado, // CALCULADO: Total - Consumido
            bbs_consumidos: consumoReal, // Valor REAL decimal dos logs
            bloqueado: cb.bloqueado || saldoCalculado <= 0,
            total_recargas: totalRecargas,
            has_recharge: totalRecargas > 0
          };
        })
      );

      // Alertas apenas quando saldo é ≤20% do total do pacote
      const alerting = packagesData.filter(p => {
        const percentual = p.pacote_bbs_incluidos > 0 ? (p.saldo_bbs / p.pacote_bbs_incluidos) * 100 : 0;
        return p.bloqueado || percentual <= 20;
      }).length;
      
      setPackages(packagesData);
      setAlertingChatbots(alerting);
    } catch (error) {
      console.error('Erro ao buscar pacotes:', error);
    } finally {
      setLoading(false);
    }
  };

  // Agrupar chatbots por plano
  const getPackageGroups = (): PackageGroup[] => {
    const groups: Record<string, PackageGroup> = {};
    
    packages.forEach(pkg => {
      const key = pkg.pacote_tipo;
      if (!groups[key]) {
        groups[key] = {
          pacote_tipo: pkg.pacote_tipo,
          pacote_nome: pkg.pacote_nome,
          pacote_bbs_incluidos: pkg.pacote_bbs_incluidos,
          totalSaldo: 0,
          totalConsumido: 0,
          totalRecargas: 0,
          chatbots: []
        };
      }
      groups[key].totalSaldo += pkg.saldo_bbs;
      groups[key].totalConsumido += pkg.bbs_consumidos;
      groups[key].totalRecargas += pkg.total_recargas;
      groups[key].chatbots.push(pkg);
    });

    // Ordenar por tipo (enterprise > business > starter)
    const order = ['enterprise', 'business', 'starter'];
    return Object.values(groups).sort((a, b) => 
      order.indexOf(a.pacote_tipo) - order.indexOf(b.pacote_tipo)
    );
  };

  // Formatar BBs - SEMPRE mostrar valor EXATO (sem K/M que mascaram consumo)
  const formatBBs = (bbs: number, includeDecimals: boolean = false) => {
    const numBBs = Number(bbs) || 0;
    
    // Milhões: mostrar com sufixo M
    if (numBBs >= 1000000) {
      return `${(numBBs / 1000000).toFixed(2)}M`;
    }
    
    // Para todos os outros valores, mostrar número exato para consumo visível
    if (includeDecimals || numBBs % 1 !== 0) {
      return numBBs.toLocaleString('pt-BR', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
    }
    
    return numBBs.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  };

  const getPackageIcon = (tipo: string) => {
    switch (tipo) {
      case 'enterprise': return Building2;
      case 'business': return Briefcase;
      default: return Star;
    }
  };

  const getPackageColor = (tipo: string) => {
    switch (tipo) {
      case 'enterprise': return 'bg-amber-500/20 text-amber-500 border-amber-500/30';
      case 'business': return 'bg-blue-500/20 text-blue-500 border-blue-500/30';
      default: return 'bg-green-500/20 text-green-500 border-green-500/30';
    }
  };

  const getProgressColor = (percentage: number) => {
    if (percentage < 20) return 'bg-red-500';
    if (percentage < 50) return 'bg-amber-500';
    return 'bg-green-500';
  };

  const getUniquePackageNames = () => {
    const uniquePackages = [...new Set(packages.map(p => p.pacote_nome))];
    if (uniquePackages.length === 0) return 'Sem Pacotes';
    if (uniquePackages.length === 1) return uniquePackages[0];
    if (uniquePackages.length <= 2) return uniquePackages.join(', ');
    return `${uniquePackages[0]}, +${uniquePackages.length - 1}`;
  };

  const handleRecharge = (chatbot: ChatbotPackage) => {
    setRechargeChatbot(chatbot);
    setRechargeModalOpen(true);
  };

  const handleStats = (chatbot: ChatbotPackage) => {
    setStatsChatbot(chatbot);
    setStatsModalOpen(true);
  };

  const handleRechargeSuccess = () => {
    fetchUserPackages();
    setRechargeModalOpen(false);
    setRechargeChatbot(null);
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-border bg-background/50 animate-pulse">
        <Package className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm">...</span>
      </div>
    );
  }

  if (packages.length === 0) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-border bg-background/80 text-muted-foreground">
        <Package className="w-4 h-4" />
        <span className="text-sm">Sem Chatbots</span>
      </div>
    );
  }

  const packageGroups = getPackageGroups();

  return (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="flex items-center gap-2 px-3 py-1.5 h-auto rounded-full bg-background/80 backdrop-blur-sm hover:bg-accent transition-colors"
          >
            <Package className="w-4 h-4" />
            <span className="text-sm font-medium">{getUniquePackageNames()}</span>
            <ChevronDown className="w-3 h-3 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-96 p-0" align="end">
          <div className="p-3 border-b border-border flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-sm">Meus Pacotes Ativos</h4>
              <p className="text-xs text-muted-foreground">
                {packages.length} chatbot{packages.length !== 1 ? 's' : ''} • {packageGroups.length} plano{packageGroups.length !== 1 ? 's' : ''}
              </p>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7"
              onClick={fetchUserPackages}
            >
              <RefreshCw className="w-3 h-3" />
            </Button>
          </div>
          
          <div className="max-h-96 overflow-y-auto">
            {packageGroups.map((group) => {
              const Icon = getPackageIcon(group.pacote_tipo);
              // Total do grupo = (BBs do pacote * chatbots) + total de recargas
              const totalPlanoBase = group.pacote_bbs_incluidos * group.chatbots.length;
              const totalPlano = totalPlanoBase + group.totalRecargas;
              const percentageGrupo = totalPlano > 0 ? Math.min(100, Math.round((group.totalSaldo / totalPlano) * 100)) : 0;
              
              return (
                <div key={group.pacote_tipo} className="border-b border-border last:border-b-0">
                  {/* Header do grupo/plano */}
                  <div className="p-3 bg-muted/30">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className={`${getPackageColor(group.pacote_tipo)} flex items-center gap-1`}>
                        <Icon className="w-3 h-3" />
                        {group.pacote_nome}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {group.chatbots.length} chatbot{group.chatbots.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                    
                    {/* Totais do grupo */}
                    <div className="grid grid-cols-3 gap-2 text-xs mb-2">
                      <div>
                        <p className="text-muted-foreground">Total</p>
                        <p className="font-bold">{formatBBs(totalPlano)} BBs</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Consumido</p>
                        <p className="font-bold text-amber-600">{formatBBs(group.totalConsumido, true)} BBs</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Restante</p>
                        <p className={`font-bold ${percentageGrupo < 20 ? 'text-red-500' : percentageGrupo < 50 ? 'text-amber-500' : 'text-green-500'}`}>
                          {formatBBs(group.totalSaldo)} BBs
                        </p>
                      </div>
                    </div>
                    
                    <Progress 
                      value={percentageGrupo} 
                      className="h-1.5"
                      indicatorClassName={getProgressColor(percentageGrupo)}
                    />
                  </div>
                  
                  {/* Lista de chatbots do grupo */}
                  {group.chatbots.map((chatbot) => {
                    // Total = pacote + recargas
                    const totalChatbot = chatbot.pacote_bbs_incluidos + chatbot.total_recargas;
                    // Percentual baseado no total REAL
                    const percentage = totalChatbot > 0 
                      ? Math.min(100, Math.round((chatbot.saldo_bbs / totalChatbot) * 100))
                      : 0;
                    // Determinar origem: usando plano ou recarga
                    const usandoRecarga = chatbot.has_recharge && chatbot.saldo_bbs > chatbot.pacote_bbs_incluidos;
                    
                    return (
                      <div
                        key={chatbot.id}
                        className={`p-3 border-t border-border/50 hover:bg-accent/30 transition-colors ${chatbot.bloqueado ? 'bg-red-500/5' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-medium text-sm truncate">{chatbot.nome}</p>
                              {/* Selo de origem do consumo */}
                              {chatbot.has_recharge && (
                                usandoRecarga ? (
                                  <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/30 text-[10px] gap-0.5 px-1 py-0">
                                    <CreditCard className="w-2.5 h-2.5" />
                                    Recarga
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-[10px] gap-0.5 px-1 py-0">
                                    <Package className="w-2.5 h-2.5" />
                                    Plano
                                  </Badge>
                                )
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>Restante: <span className={`font-semibold ${percentage < 20 ? 'text-red-500' : ''}`}>{formatBBs(chatbot.saldo_bbs)}</span></span>
                              <span>•</span>
                              <span>Total: <span className="font-semibold">{formatBBs(totalChatbot)}</span></span>
                              <span>•</span>
                              <span>Consumido: <span className="font-semibold text-amber-600">{formatBBs(chatbot.bbs_consumidos, true)}</span></span>
                            </div>
                            {/* Mostrar detalhes de recarga se existir */}
                            {chatbot.has_recharge && (
                              <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                                <span>Plano: {formatBBs(chatbot.pacote_bbs_incluidos)}</span>
                                <span>+</span>
                                <span className="text-blue-500">Recarga: {formatBBs(chatbot.total_recargas)}</span>
                              </div>
                            )}
                          </div>
                          
                          {chatbot.bloqueado && (
                            <Badge variant="destructive" className="text-xs shrink-0">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Bloqueado
                            </Badge>
                          )}
                        </div>
                        
                        {/* Barra de progresso individual */}
                        <Progress 
                          value={percentage} 
                          className="h-1 mb-2"
                          indicatorClassName={getProgressColor(percentage)}
                        />
                        
                        {/* Botões de ação */}
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="flex-1 h-7 text-xs gap-1"
                            onClick={() => handleStats(chatbot)}
                          >
                            <BarChart3 className="w-3 h-3" />
                            Estatísticas
                          </Button>
                          <Button 
                            size="sm" 
                            className="flex-1 h-7 text-xs gap-1"
                            onClick={() => handleRecharge(chatbot)}
                          >
                            <Coins className="w-3 h-3" />
                            Carregar
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
          
          {onRechargeClick && (
            <div className="p-3 border-t border-border">
              <Button 
                size="sm" 
                variant="outline"
                className="w-full gap-2"
                onClick={onRechargeClick}
              >
                <Coins className="w-4 h-4" />
                Recarregar Todos
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

      {/* Modal de Recarga */}
      <RechargeModal
        isOpen={rechargeModalOpen}
        onClose={() => {
          setRechargeModalOpen(false);
          setRechargeChatbot(null);
        }}
        chatbot={rechargeChatbot ? {
          id: rechargeChatbot.id,
          nome: rechargeChatbot.nome,
          saldo_bbs: rechargeChatbot.saldo_bbs,
          pacote: {
            nome: rechargeChatbot.pacote_nome,
            tipo: rechargeChatbot.pacote_tipo
          }
        } : null}
        onSuccess={handleRechargeSuccess}
      />

      {/* Modal de Estatísticas */}
      <ChatbotStatsModal
        isOpen={statsModalOpen}
        onClose={() => {
          setStatsModalOpen(false);
          setStatsChatbot(null);
        }}
        chatbot={statsChatbot ? {
          id: statsChatbot.id,
          nome: statsChatbot.nome,
          saldo_bbs: statsChatbot.saldo_bbs,
          bbs_consumidos: statsChatbot.bbs_consumidos,
          bloqueado: statsChatbot.bloqueado,
          pacote: {
            nome: statsChatbot.pacote_nome,
            tipo: statsChatbot.pacote_tipo,
            bbs_incluidos: statsChatbot.pacote_bbs_incluidos
          }
        } : null}
      />
    </>
  );
}