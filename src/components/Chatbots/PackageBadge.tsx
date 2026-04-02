import { Badge } from '@/components/ui/badge';
import { Star, Briefcase, Building2, Coins, TrendingDown, RefreshCw, Package, CreditCard } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

interface PackageBadgeProps {
  packageType?: 'starter' | 'business' | 'enterprise' | null;
  packageName?: string;
  packageDetails?: string[]; // Detalhes personalizados do pacote
  saldoBBs?: number;
  consumidoBBs?: number; // Consumo total para exibir
  totalBBs?: number; // Total do pacote + recargas para calcular percentagem
  pacoteBBsOriginal?: number; // BBs originais do pacote (sem recargas)
  totalRecargas?: number; // Total de BBs adicionados via recarga
  bloqueado?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showProgress?: boolean;
  showConsumo?: boolean; // Mostrar campo de consumido
  showDetails?: boolean; // Mostrar detalhes do pacote
  hasRecharge?: boolean; // Se teve recarga aplicada
}

export default function PackageBadge({ 
  packageType, 
  packageName,
  packageDetails = [],
  saldoBBs = 0, 
  consumidoBBs = 0,
  totalBBs,
  pacoteBBsOriginal,
  totalRecargas = 0,
  bloqueado = false,
  size = 'sm',
  showProgress = false,
  showConsumo = false,
  showDetails = false,
  hasRecharge = false
}: PackageBadgeProps) {
  const getPackageInfo = () => {
    switch (packageType) {
      case 'enterprise':
        return {
          label: packageName || 'Enterprise',
          icon: Building2,
          className: 'bg-gradient-to-r from-amber-500 to-amber-600 text-white border-0',
          defaultBBs: 50000
        };
      case 'business':
        return {
          label: packageName || 'Business',
          icon: Briefcase,
          className: 'bg-gradient-to-r from-blue-500 to-blue-600 text-white border-0',
          defaultBBs: 20000
        };
      case 'starter':
      default:
        return {
          label: packageName || 'Starter',
          icon: Star,
          className: 'bg-gradient-to-r from-primary to-primary/80 text-primary-foreground border-0',
          defaultBBs: 5000
        };
    }
  };

  const info = getPackageInfo();
  const Icon = info.icon;
  const total = totalBBs || info.defaultBBs;
  
  // BBs originais do pacote para cálculo de origem do consumo
  const pacoteOriginal = pacoteBBsOriginal || info.defaultBBs;

  // Formatar BBs - SEMPRE mostrar valor EXATO para consumo visível
  const formatBBs = (bbs: number, includeDecimals: boolean = false) => {
    const numBBs = Number(bbs) || 0;
    
    // Para milhões (>= 1M), mostrar com sufixo M e 2 decimais
    if (numBBs >= 1000000) {
      return `${(numBBs / 1000000).toFixed(2)}M`;
    }
    
    // Para valores >= 10000, mostrar número completo SEM arredondamento K
    // Isso garante que 4993 não vira "5.0K" - mostra "4.993" ou "4993"
    if (numBBs >= 10000) {
      // Mostrar valor inteiro exato para clareza
      return numBBs.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    }
    
    // Para valores >= 1000, também mostrar exato
    if (numBBs >= 1000) {
      return numBBs.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    }
    
    // Para valores menores, sempre mostrar com 2 decimais para consumo fracionário
    if (includeDecimals || numBBs % 1 !== 0) {
      return numBBs.toFixed(2);
    }
    
    return numBBs.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  };

  // FONTE ÚNICA DE VERDADE: Usar saldo DIRETO do banco, não recalcular
  // O banco já tem o valor correto após consumo e recargas
  const consumidoNum = Number(consumidoBBs) || 0;
  const totalNum = Number(total) || 1;
  
  // CRÍTICO: Usar saldoBBs DIRETO do banco - é o valor real após recargas
  const saldoNum = Number(saldoBBs) || 0;
  
  const rawPercentage = totalNum > 0 ? (saldoNum / totalNum) * 100 : 0;
  // CRÍTICO: Se há qualquer consumo > 0, nunca mostrar 100%
  const percentage = consumidoNum > 0.01
    ? Math.min(99.9, Math.max(0, Math.floor(rawPercentage * 10) / 10))
    : Math.min(100, Math.max(0, Math.round(rawPercentage)));
  
  // Determinar origem do consumo: plano ou recarga
  // Se o saldo atual > pacote original, ainda há recarga disponível
  const usandoRecarga = hasRecharge && saldoNum > pacoteOriginal;
  const usandoPlano = !hasRecharge || saldoNum <= pacoteOriginal;
  
  // Determinar cor baseada na percentagem
  const getStatusColor = () => {
    if (bloqueado || saldoBBs <= 0) return {
      text: 'text-red-600',
      bg: 'bg-red-100 dark:bg-red-900/30',
      progress: 'bg-red-500',
      indicator: 'text-red-500'
    };
    if (percentage <= 20) return {
      text: 'text-red-600',
      bg: 'bg-red-100 dark:bg-red-900/30',
      progress: 'bg-red-500',
      indicator: 'text-red-500'
    };
    if (percentage < 50) return {
      text: 'text-amber-600',
      bg: 'bg-amber-100 dark:bg-amber-900/30',
      progress: 'bg-amber-500',
      indicator: 'text-amber-500'
    };
    return {
      text: 'text-green-600',
      bg: 'bg-green-100 dark:bg-green-900/30',
      progress: 'bg-green-500',
      indicator: 'text-green-500'
    };
  };

  const statusColor = getStatusColor();

  const iconSize = size === 'sm' ? 'w-3 h-3' : size === 'md' ? 'w-4 h-4' : 'w-5 h-5';
  const textSize = size === 'sm' ? 'text-xs' : size === 'md' ? 'text-sm' : 'text-base';
  const padding = size === 'sm' ? 'px-2 py-0.5' : size === 'md' ? 'px-3 py-1' : 'px-4 py-1.5';

  // Indicar queda visual se consumo > 0
  const showDropIndicator = consumidoBBs > 0 && percentage < 100;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 flex-wrap">
        <Badge className={`${info.className} ${padding} ${textSize} font-medium`}>
          <Icon className={`${iconSize} mr-1`} />
          {info.label}
        </Badge>
        <Badge variant="outline" className={`${statusColor.bg} ${statusColor.text} ${padding} ${textSize} font-mono`}>
          {formatBBs(saldoBBs)} BBs
          {bloqueado && <span className="ml-1">⚠️</span>}
        </Badge>
        {/* Indicador de percentagem com seta de queda */}
        <span className={`${textSize} font-bold ${statusColor.indicator} flex items-center gap-1`}>
          {showDropIndicator && <TrendingDown className="w-3 h-3" />}
          {percentage}%
        </span>
        {/* Selo de Origem do Consumo: Plano ou Recarga */}
        {hasRecharge && (
          usandoRecarga ? (
            <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/30 text-xs gap-1">
              <CreditCard className="w-3 h-3" />
              Utilizando Recarga
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-xs gap-1">
              <Package className="w-3 h-3" />
              Utilizando Plano
            </Badge>
          )
        )}
      </div>

      {/* Exibir detalhes personalizados do pacote */}
      {showDetails && packageDetails && packageDetails.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {packageDetails.map((detail, idx) => (
            <Badge 
              key={idx} 
              variant="outline" 
              className="text-xs bg-primary/5 text-primary border-primary/20"
            >
              {detail}
            </Badge>
          ))}
        </div>
      )}
      
      {/* Mostrar saldo disponível de forma clara */}
      {showConsumo && (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm">
            <Coins className="w-4 h-4 text-primary" />
            <span className="text-muted-foreground font-medium">SALDO DISPONÍVEL:</span>
            <span className={`font-bold ${statusColor.text}`}>
              {formatBBs(saldoNum, true)} BBs
            </span>
          </div>
          <p className="text-xs text-muted-foreground pl-6">
            O seu chatbot consome créditos de mensagens.
          </p>
        </div>
      )}
      
      {/* Detalhes de Plano vs Recarga quando há recarga */}
      {hasRecharge && totalRecargas > 0 && showProgress && (
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Package className="w-3 h-3 text-emerald-500" />
            <span>Plano: {formatBBs(pacoteOriginal)}</span>
          </div>
          <div className="flex items-center gap-1">
            <CreditCard className="w-3 h-3 text-blue-500" />
            <span>Recarga: +{formatBBs(totalRecargas)}</span>
          </div>
        </div>
      )}
      
      {/* Barra de progresso opcional */}
      {showProgress && (
        <div className="w-full">
          <Progress 
            value={percentage} 
            className="h-2"
            indicatorClassName={statusColor.progress}
          />
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>Restante: {formatBBs(saldoNum)}</span>
            <span>Total: {formatBBs(totalNum)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
