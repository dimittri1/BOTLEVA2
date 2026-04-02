import { useMemo, useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  MessageCircle, 
  Edit, 
  Code, 
  Shield, 
  FileText,
  Copy,
  CheckCircle2,
  FolderInput,
  BarChart3,
  Coins,
  Package,
  AlertTriangle,
  Lock,
  Tag,
  TrendingUp
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PackageBadge from './PackageBadge';
import { supabase } from '@/integrations/supabase/client';
import { buildPublicWidgetEmbedCode } from '@/utils/embed';
import { resolveAppAssetUrl } from '@/utils/urls';

interface Categoria {
  id: string;
  nome: string;
}

interface ChatbotCardProps {
  chatbot: {
    id: string;
    nome: string;
    icone_url?: string;
    categoria_id?: string | null;
    categoria?: { nome: string } | null;
    usuario?: { nome: string; email: string };
    n8n_endpoint_url?: string;
    pacote?: { tipo: string; nome: string; bbs_incluidos?: number; detalhes?: string[] } | null;
    saldo_bbs?: number;
    bbs_consumidos?: number;
    total_bbs_real?: number; // pacote + recargas
    pacote_bbs_original?: number; // BBs originais do pacote
    total_recargas?: number; // Total de recargas aplicadas
    has_recharge?: boolean; // Se teve recarga aplicada
    bloqueado?: boolean;
    modos: {
      inicio: boolean;
      conversa: boolean;
      ajuda: boolean;
    };
    iframe_config?: {
      allowedModes: string[];
      defaultMode: string;
      extendEnabled: boolean;
    };
  };
  categorias: Categoria[];
  onEdit: (chatbot: any) => void;
  onChat: (chatbot: any) => void;
  onPermissions?: (chatbot: any) => void;
  onLogs?: (chatbot: any) => void;
  onCopyIframe?: (chatbot: any) => void;
  onIntegrationSettings?: (chatbot: any) => void;
  onMoveToCategory?: (chatbot: any, newCategoryId: string | null) => void;
  onStats?: (chatbot: any) => void;
  onRecharge?: (chatbot: any) => void;
  onPackage?: (chatbot: any) => void;
  isAdmin?: boolean;
  canEdit?: boolean;
}

export default function ChatbotCard({ 
  chatbot,
  categorias,
  onEdit, 
  onChat, 
  onPermissions,
  onLogs,
  onCopyIframe,
  onIntegrationSettings,
  onMoveToCategory,
  onStats,
  onRecharge,
  onPackage,
  isAdmin = false,
  canEdit = true
}: ChatbotCardProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [topics, setTopics] = useState<{ id: string; tema: string; contagem: number }[]>([]);
  const attemptedRegenerateRef = useRef(false);
  
  // Fetch topics for non-admin users
  useEffect(() => {
    if (!isAdmin && chatbot.id) {
      attemptedRegenerateRef.current = false;
      fetchTopics();
    }
  }, [chatbot.id, isAdmin]);
  
  const fetchTopics = async () => {
    try {
      const { data } = await supabase
        .from('chatbot_temas')
        .select('id, tema, contagem')
        .eq('chatbot_id', chatbot.id)
        .order('contagem', { ascending: false })
        .limit(8);

      const banned = /\b(erro|fallback|endpoint|n8n|claude|gpt|lovable|supabase|api|http|https)\b/i;
      const meta = /\b(mensagem inicial|saudaç)\b/i;

      const invalidPatterns: RegExp[] = [
        /^<[^>]+>$/,
        /<[^>]+>/,
        /^#[a-f0-9]{3,6};?$/i,
        /^style$/i,
        /^font[-_]/i,
        /^color$/i,
        /^www\./i,
        /^\d+$/,
      ];

      const isInvalid = (tema: string) => {
        const t = (tema || '').trim().toLowerCase();
        const words = t.split(/\s+/).filter(Boolean);
        if (!t || words.length < 2) return true;
        if (banned.test(t) || meta.test(t)) return true;
        return invalidPatterns.some((p) => p.test(t));
      };

      const normalized = (data || []).map((t) => ({
        ...t,
        tema: (t.tema || '').replace(/\s+/g, ' ').trim(),
      }));

      const valid = normalized.filter((t) => !isInvalid(t.tema));
      setTopics(valid);

      const hasInvalid = normalized.some((t) => isInvalid(t.tema));

      // If any invalid topics exist in DB, regenerate once to purge them
      if ((data || []).length > 0 && hasInvalid && !attemptedRegenerateRef.current) {
        attemptedRegenerateRef.current = true;
        await supabase.functions.invoke('extract-topics', {
          body: { chatbotId: chatbot.id, forceRefresh: true },
        });
        await fetchTopics();
      }
    } catch (error) {
      console.error('Erro ao buscar temas:', error);
    }
  };

  const avatarKey = `${chatbot.id}:${chatbot.icone_url ?? 'no-icon'}`;
  const avatarSrc = useMemo(() => {
    const raw = resolveAppAssetUrl(chatbot.icone_url)?.trim();
    if (!raw) return undefined;
    if (raw.startsWith('data:')) return raw;

    try {
      const u = new URL(raw);
      u.searchParams.set('cb', chatbot.id);
      return u.toString();
    } catch {
      const sep = raw.includes('?') ? '&' : '?';
      return `${raw}${sep}cb=${encodeURIComponent(chatbot.id)}`;
    }
  }, [chatbot.id, chatbot.icone_url]);

  const handleCopyIframe = async () => {
    const iframeConfig = chatbot.iframe_config || {
      allowedModes: ['conversa'],
      defaultMode: 'conversa',
      extendEnabled: false
    };

    const iframeCode = buildPublicWidgetEmbedCode(chatbot.id);

    try {
      await navigator.clipboard.writeText(iframeCode);
      setCopied(true);
      toast({
        title: "Copiado!",
        description: "Código do iframe copiado para a área de transferência",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível copiar o código",
        variant: "destructive",
      });
    }
  };

  const getModosBadges = () => {
    // Apenas mostrar modos para admin
    if (!isAdmin) return [];
    const modos = [];
    if (chatbot.modos.inicio) modos.push('Início');
    if (chatbot.modos.conversa) modos.push('Conversa');
    if (chatbot.modos.ajuda) modos.push('Ajuda');
    return modos;
  };

  const getChatbotInitial = () => {
    return chatbot.nome.charAt(0).toUpperCase();
  };

  // CRÍTICO: Usar valor DIRETO do banco - o chatbot.bloqueado e saldo_bbs vêm atualizados via Realtime
  const isChatbotBlocked = chatbot.bloqueado === true;

  // Filter out technical/invalid topics
  const isInvalidTopic = (tema: string): boolean => {
    const invalidPatterns = [
      /^<[^>]+>$/,           // HTML tags like <ul>, </ul>
      /^#[a-f0-9]{3,6};?$/i, // Color codes like #ff0000
      /^style/i,             // CSS terms
      /^font-/i,             // CSS font properties
      /^color/i,             // CSS color
      /^\[?erro\]?$/i,       // Error terms
      /^endpoint$/i,         // Technical terms
      /^fallback$/i,         // Technical terms
      /^claude\]?$/i,        // AI names
      /^api$/i,              // Technical terms
      /^http/i,              // URLs
      /^www\./i,             // URLs
      /^você$/i,             // Common pronouns that aren't useful
      /^\d+$/,               // Pure numbers
    ];
    return invalidPatterns.some(p => p.test(tema.trim()));
  };

  // Get category name - SEMPRE retornar categoria real se existir
  const getCategoryName = () => {
    // Primeiro: verificar categoria direta do join
    if (chatbot.categoria?.nome) {
      return chatbot.categoria.nome;
    }
    // Segundo: buscar na lista de categorias pelo ID
    if (chatbot.categoria_id) {
      const cat = categorias.find(c => c.id === chatbot.categoria_id);
      if (cat?.nome) {
        return cat.nome;
      }
      // Se tem ID mas não encontrou, ainda é melhor que "Sem categoria"
      // Pode ser que a categoria existe mas não foi carregada
      console.warn(`[ChatbotCard] Categoria ID ${chatbot.categoria_id} não encontrada para ${chatbot.nome}`);
    }
    // Apenas retornar "Sem categoria" se realmente não tem categoria_id
    return chatbot.categoria_id ? 'Carregando...' : 'Sem categoria';
  };

  return (
    <Card className={`group hover:shadow-lg transition-all duration-200 border-border/40 bg-card/50 backdrop-blur-sm h-full flex flex-col ${isChatbotBlocked ? 'border-destructive/50 bg-destructive/5' : ''}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Avatar key={avatarKey} className={`w-12 h-12 border-2 ${isChatbotBlocked ? 'border-destructive' : 'border-border'}`}>
                <AvatarImage
                  key={avatarKey}
                  src={avatarSrc}
                  alt={chatbot.nome}
                  loading="lazy"
                  decoding="async"
                />
                <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                  {getChatbotInitial()}
                </AvatarFallback>
              </Avatar>
              {isChatbotBlocked && (
                <div className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-1">
                  <Lock className="w-3 h-3" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <CardTitle className="text-lg leading-tight truncate flex items-center gap-2">
                {chatbot.nome}
                <button
                  type="button"
                  className="ml-1 hover:opacity-80 focus:outline-none flex items-center"
                  title={chatbot.n8n_endpoint_url ? 'Responde via n8n — clicar para configurar' : 'Responde via API padrão — clicar para configurar'}
                  onClick={() => onIntegrationSettings?.(chatbot)}
                >
                  {chatbot.n8n_endpoint_url ? (
                    <img src="/images/n8n-icon.png" alt="n8n" className="w-4 h-4" />
                  ) : (
                    <span className="text-lg leading-none">🔐</span>
                  )}
                </button>
              </CardTitle>
              <CardDescription className="text-sm flex items-center gap-2">
                {getCategoryName()}
                {isChatbotBlocked && (
                  <Badge variant="destructive" className="text-xs gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    Bloqueado
                  </Badge>
                )}
              </CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="py-3 flex-1">
        <div className="space-y-3">
          {isAdmin && chatbot.usuario && (
            <div className="text-sm text-muted-foreground">
              <span className="font-medium">Usuário:</span> {chatbot.usuario.nome}
            </div>
          )}

          {onMoveToCategory && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <FolderInput className="w-3 h-3" />
                Mover para categoria:
              </label>
              <Select
                value={chatbot.categoria_id || 'sem-categoria'}
                onValueChange={(value) => {
                  const newCategoryId = value === 'sem-categoria' ? null : value;
                  onMoveToCategory(chatbot, newCategoryId);
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Selecione categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sem-categoria">Sem Categoria</SelectItem>
                  {categorias.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          
          {/* Package Badge with BBs and Progress */}
          <PackageBadge
            packageType={chatbot.pacote?.tipo as any}
            packageName={chatbot.pacote?.nome}
            packageDetails={chatbot.pacote?.detalhes}
            saldoBBs={chatbot.saldo_bbs}
            consumidoBBs={chatbot.bbs_consumidos}
            totalBBs={chatbot.total_bbs_real || chatbot.pacote?.bbs_incluidos}
            pacoteBBsOriginal={chatbot.pacote_bbs_original || chatbot.pacote?.bbs_incluidos}
            totalRecargas={chatbot.total_recargas}
            bloqueado={chatbot.bloqueado}
            showProgress={!isAdmin}
            showConsumo={!isAdmin}
            showDetails={!isAdmin}
            hasRecharge={chatbot.has_recharge}
          />
          
          {/* Topics Section - only for non-admin users */}
          {!isAdmin && topics.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Tag className="w-3 h-3" />
                Temas mais frequentes:
              </p>
              <div className="flex flex-wrap gap-1">
                {topics
                  .filter(t => !isInvalidTopic(t.tema))
                  .slice(0, 4)
                  .map((topic, idx) => (
                  <Badge 
                    key={topic.id} 
                    variant="outline" 
                    className={`text-xs flex items-center gap-1 ${
                      idx === 0 ? 'bg-primary/10 text-primary border-primary/30' :
                      idx === 1 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' :
                      'bg-muted'
                    }`}
                  >
                    <TrendingUp className="w-2.5 h-2.5" />
                    {topic.tema}
                  </Badge>
                ))}
                {topics.length > 4 && (
                  <Badge variant="secondary" className="text-xs">
                    +{topics.length - 4}
                  </Badge>
                )}
              </div>
            </div>
          )}
          
          <div className="flex flex-wrap gap-1">
            {getModosBadges().map((modo) => (
              <Badge key={modo} variant="secondary" className="text-xs">
                {modo}
              </Badge>
            ))}
          </div>
        </div>
      </CardContent>

      <CardFooter className="pt-3 flex-col gap-2">
        {/* Alerta de bloqueio com botão de recarga */}
        {isChatbotBlocked && onRecharge && (
          <div className="w-full bg-destructive/10 border border-destructive/30 rounded-lg p-3 mb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="w-4 h-4" />
                <span className="text-sm font-medium">Saldo esgotado</span>
              </div>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => onRecharge(chatbot)}
                className="gap-1"
              >
                <Coins className="w-3 h-3" />
                Recarregar
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 w-full">
          <Button
            size="sm"
            onClick={() => onChat(chatbot)}
            className="flex-1 gap-2"
            disabled={isChatbotBlocked}
          >
            <MessageCircle className="w-4 h-4" />
            {isChatbotBlocked ? 'Bloqueado' : 'Conversar'}
          </Button>
          
          {/* Iframe apenas para admin */}
          {isAdmin && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onCopyIframe ? onCopyIframe(chatbot) : handleCopyIframe()}
              className="gap-2"
            >
              {copied ? (
                <CheckCircle2 className="w-4 h-4 text-green-600" />
              ) : (
                <Code className="w-4 h-4" />
              )}
              Iframe
            </Button>
          )}
        </div>
        
        {/* Botões de Estatísticas e Recarga com nomes - visíveis para todos */}
        <div className="flex gap-2 w-full">
          {onStats && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onStats(chatbot)}
              className="flex-1 gap-2"
            >
              <BarChart3 className="w-4 h-4" />
              Estatísticas
            </Button>
          )}
          {onRecharge && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onRecharge(chatbot)}
              className="flex-1 gap-2"
            >
              <Coins className="w-4 h-4" />
              Recarga
            </Button>
          )}
        </div>
        
        {canEdit && (
          <div className="flex gap-2 w-full">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onEdit(chatbot)}
              className="flex-1 gap-2"
            >
              <Edit className="w-4 h-4" />
              Editar
            </Button>
            
            {onLogs && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onLogs(chatbot)}
                className="gap-2"
              >
                <FileText className="w-4 h-4" />
                Logs
              </Button>
            )}
            
            {isAdmin && onPermissions && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onPermissions(chatbot)}
                className="gap-2"
              >
                <Shield className="w-4 h-4" />
                Permissões
              </Button>
            )}
          </div>
        )}
        
        {/* Botão Alterar Pacote - apenas admin */}
        {isAdmin && onPackage && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => onPackage(chatbot)}
            className="w-full gap-2"
          >
            <Package className="w-4 h-4" />
            Alterar Pacote
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
