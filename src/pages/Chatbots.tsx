import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Search, Bot, Folder, FolderOpen, Settings2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

import ChatbotCard from '@/components/Chatbots/ChatbotCard';
import ChatbotModal from '@/components/Chatbots/EnhancedChatbotModal';
import ChatbotChat from '@/components/Chatbots/ChatbotChat';
import PermissionsModal from '@/components/Chatbots/PermissionsModal';
import EnhancedChatbotLogs from '@/components/Chatbots/EnhancedChatbotLogs';
import CategoryManager from '@/components/Chatbots/CategoryManager';
import N8nIntegrationModal from '@/components/Chatbots/N8nIntegrationModal';
import RechargeModal from '@/components/Chatbots/RechargeModal';
import ChatbotStatsModal from '@/components/Chatbots/ChatbotStatsModal';
import { buildPublicWidgetEmbedCode } from '@/utils/embed';

interface Chatbot {
  id: string;
  nome: string;
  icone_url?: string;
  categoria_id?: string;
  system_prompt: string;
  url_base?: string;
  n8n_endpoint_url?: string;
  pacote_id?: string;
  saldo_bbs?: number;
  bbs_consumidos?: number;
  bloqueado?: boolean;
  modos: {
    inicio: boolean;
    conversa: boolean;
    ajuda: boolean;
  };
  iframe_config: {
    allowedModes: string[];
    defaultMode: string;
    extendEnabled: boolean;
  };
  response_format: {
    markdown: boolean;
    links: boolean;
  };
  temperatura: number;
  usuario_id?: string;
  categoria?: { nome: string };
  usuario?: { nome: string; email: string };
  pacote?: { tipo: string; nome: string; bbs_incluidos: number };
  about_config?: {
    description: string;
    subtitle: string;
    specialties: string[];
    functionalities: string[];
  };
  custom_suggestions?: string[];
  style_config?: any;
}

interface Categoria {
  id: string;
  nome: string;
}

export default function Chatbots() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingChatbot, setEditingChatbot] = useState<Chatbot | undefined>();
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [activeChatbot, setActiveChatbot] = useState<Chatbot | undefined>();
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const [permissionsChatbot, setPermissionsChatbot] = useState<Chatbot | undefined>();
  const [logsModalOpen, setLogsModalOpen] = useState(false);
  const [logsChatbot, setLogsChatbot] = useState<Chatbot | undefined>();
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<{ id: string; nome: string } | null>(null);
  const [n8nModalOpen, setN8nModalOpen] = useState(false);
  const [n8nChatbot, setN8nChatbot] = useState<Chatbot | null>(null);
  const [rechargeModalOpen, setRechargeModalOpen] = useState(false);
  const [rechargeChatbot, setRechargeChatbot] = useState<Chatbot | null>(null);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [statsChatbot, setStatsChatbot] = useState<Chatbot | null>(null);

  useEffect(() => {
    if (user?.id) {
      fetchChatbots();
      fetchCategorias();
    }
  }, [user?.id, user?.tipo]);

  const fetchChatbots = async () => {
    try {
      setLoading(true);
      console.log('[DEBUG] Iniciando fetchChatbots - Tipo de usuário:', user?.tipo, 'User ID:', user?.id);

      if (!user?.id) {
        console.log('[DEBUG] Usuário não autenticado, abortando fetch');
        setChatbots([]);
        setLoading(false);
        return;
      }

      // CRÍTICO: Definir contexto do usuário para RLS antes de cada query
      try {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
        console.log('[DEBUG] Contexto do usuário definido com sucesso');
      } catch (rpcError) {
        console.error('[ERRO] Falha ao definir contexto do usuário:', rpcError);
      }

      let chatbotsData: any[] = [];

      if (user.tipo === 'admin') {
        // ADMIN: Ver todos os chatbots
        console.log('[DEBUG] Usuário é ADMIN - buscando todos os chatbots');
        const { data, error } = await supabase
          .from('chatbots')
          .select(`
            *,
            categoria:categorias(nome),
            usuario:usuarios(nome, email),
            pacote:pacotes(nome, tipo, bbs_incluidos, detalhes)
          `);

        if (error) {
          console.error('[ERRO] Error fetching chatbots (admin):', error);
          throw error;
        }
        chatbotsData = data || [];
      } else {
        // USUÁRIO FINAL: Ver apenas chatbots próprios OU com permissão
        console.log('[DEBUG] Usuário FINAL - buscando apenas chatbots próprios ou com permissão');
        
        // 1. Buscar chatbots onde o usuário é dono
        const { data: ownedChatbots, error: ownedError } = await supabase
          .from('chatbots')
          .select(`
            *,
            categoria:categorias(nome),
            usuario:usuarios(nome, email),
            pacote:pacotes(nome, tipo, bbs_incluidos, detalhes)
          `)
          .eq('usuario_id', user.id);

        if (ownedError) {
          console.error('[ERRO] Error fetching owned chatbots:', ownedError);
        }

        // 2. Buscar chatbots com permissão via chatbot_permissoes
        const { data: permissions, error: permError } = await supabase
          .from('chatbot_permissoes')
          .select('chatbot_id')
          .eq('usuario_id', user.id);

        if (permError) {
          console.error('[ERRO] Error fetching permissions:', permError);
        }

        const permittedChatbotIds = (permissions || []).map(p => p.chatbot_id);
        console.log('[DEBUG] IDs de chatbots com permissão:', permittedChatbotIds);

        let permittedChatbots: any[] = [];
        if (permittedChatbotIds.length > 0) {
          const { data: permChatbots, error: permChatbotsError } = await supabase
            .from('chatbots')
            .select(`
              *,
              categoria:categorias(nome),
              usuario:usuarios(nome, email),
              pacote:pacotes(nome, tipo, bbs_incluidos, detalhes)
            `)
            .in('id', permittedChatbotIds);

          if (permChatbotsError) {
            console.error('[ERRO] Error fetching permitted chatbots:', permChatbotsError);
          }
          permittedChatbots = permChatbots || [];
        }

        // 3. Combinar e remover duplicados
        const allChatbots = [...(ownedChatbots || []), ...permittedChatbots];
        const uniqueIds = new Set<string>();
        chatbotsData = allChatbots.filter(c => {
          if (uniqueIds.has(c.id)) return false;
          uniqueIds.add(c.id);
          return true;
        });

        console.log('[DEBUG] Total de chatbots para usuário final:', chatbotsData.length);
      }

      // Transform data to match our interface
      const transformedData = chatbotsData.map(item => ({
        ...item,
        modos: item.modos as any || { inicio: true, conversa: true, ajuda: true },
        iframe_config: item.iframe_config as any || { allowedModes: ['conversa'], defaultMode: 'conversa', extendEnabled: false },
        response_format: item.response_format as any || { markdown: true, links: true }
      }));

      console.log('[DEBUG] Chatbots transformados:', transformedData.length);
      setChatbots(transformedData);
    } catch (error) {
      console.error('Error:', error);
      toast({
        title: "Erro",
        description: "Erro ao carregar chatbots",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchCategorias = async () => {
    try {
      console.log('[DEBUG] Iniciando fetchCategorias - Tipo de usuário:', user?.tipo);
      
      if (!user?.id) {
        setCategorias([]);
        return;
      }
      
      // CRÍTICO: Definir contexto do usuário para RLS antes de cada query
      try {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      } catch (rpcError) {
        console.error('[ERRO] Falha ao definir contexto do usuário:', rpcError);
      }
      
      let query = supabase
        .from('categorias')
        .select('*')
        .order('nome');

      // USUÁRIO FINAL: Ver apenas suas próprias categorias
      if (user.tipo !== 'admin') {
        query = query.eq('usuario_id', user.id);
        console.log('[DEBUG] Usuário final - filtrando categorias por usuario_id:', user.id);
      }

      const { data, error } = await query;

      if (error) {
        console.error('[ERRO] Error fetching categorias:', error);
        return;
      }

      console.log('[DEBUG] Categorias retornadas:', data?.length || 0, 'categorias');
      setCategorias(data || []);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const handleCreateChatbot = () => {
    // Se estiver dentro de uma categoria, pré-configurar o chatbot com essa categoria
    if (selectedCategory && selectedCategory.id !== 'sem-categoria') {
      setEditingChatbot({ categoria_id: selectedCategory.id } as any);
    } else {
      setEditingChatbot(undefined);
    }
    setModalOpen(true);
  };

  const handleEditChatbot = (chatbot: Chatbot) => {
    setEditingChatbot(chatbot);
    setModalOpen(true);
  };

  const handleChatWithBot = (chatbot: Chatbot) => {
    setActiveChatbot(chatbot);
    setChatModalOpen(true);
  };

  const handlePermissions = (chatbot: Chatbot) => {
    setPermissionsChatbot(chatbot);
    setPermissionsModalOpen(true);
  };

  const handleLogs = (chatbot: Chatbot) => {
    setLogsChatbot(chatbot);
    setLogsModalOpen(true);
  };

  const handleIntegrationSettings = (chatbot: Chatbot) => {
    setN8nChatbot(chatbot);
    setN8nModalOpen(true);
  };

  const handleRecharge = (chatbot: Chatbot) => {
    setRechargeChatbot(chatbot);
    setRechargeModalOpen(true);
  };

  const handleStats = (chatbot: Chatbot) => {
    setStatsChatbot(chatbot);
    setStatsModalOpen(true);
  };

  const handleRechargeSuccess = async () => {
    // Atualizar a lista de chatbots após recarga bem-sucedida
    await fetchChatbots();
  };

  const handleMoveToCategory = async (chatbot: Chatbot, newCategoryId: string | null) => {
    try {
      if (!user?.id) return;

      // CRÍTICO: Definir contexto do usuário para RLS
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      const { error } = await supabase
        .from('chatbots')
        .update({ categoria_id: newCategoryId })
        .eq('id', chatbot.id);

      if (error) throw error;

      // Atualizar estado local
      setChatbots(prev => prev.map(c => 
        c.id === chatbot.id ? { ...c, categoria_id: newCategoryId } : c
      ));

      // Refresh para atualizar nomes de categorias
      await fetchChatbots();

      toast({
        title: "Sucesso",
        description: "Chatbot movido para nova categoria",
      });
    } catch (error: any) {
      console.error('Error moving chatbot:', error);
      toast({
        title: "Erro",
        description: "Erro ao mover chatbot de categoria",
        variant: "destructive",
      });
    }
  };

  const handleCopyIframe = (chatbot: Chatbot) => {
    const iframeConfig = chatbot.iframe_config || {
      allowedModes: ['conversa'],
      defaultMode: 'conversa',
      extendEnabled: false,
    };

    const iframeCode = buildPublicWidgetEmbedCode(chatbot.id);

    navigator.clipboard
      .writeText(iframeCode)
      .then(() => {
        toast({
          title: "Sucesso",
          description: "Código do iframe copiado para a área de transferência",
        });
      })
      .catch(() => {
        toast({
          title: "Erro",
          description: "Não foi possível copiar o código",
          variant: "destructive",
        });
      });
  };

  const handleModalSave = async (chatbotData: any) => {
    try {
      console.log('[SAVE] Iniciando processo de salvamento com dados:', chatbotData)
      
      // Verificar se usuário está autenticado
      if (!user?.id) {
        throw new Error('Usuário não autenticado');
      }
      
      // Função auxiliar para validar UUIDs - NUNCA aceitar strings inválidas
      const isValidUUID = (value: any): boolean => {
        if (!value || typeof value !== 'string') return false;
        const trimmed = value.trim();
        if (!trimmed || trimmed === '' || trimmed === 'undefined' || trimmed === 'null') return false;
        // Regex para UUID válido
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        return uuidRegex.test(trimmed);
      };

      // Garantir que campos UUID vazios sejam null (NUNCA string vazia ou 'undefined')
      const selectedPacoteId = isValidUUID(chatbotData.pacote_id) ? chatbotData.pacote_id.trim() : null;

      // CRÍTICO: Preservar pasta (categoria) ao salvar.
      // O modal não oferece opção de "limpar" pasta, então categoria_id ausente/nulo deve manter o valor anterior.
      const incomingCategoriaId = isValidUUID(chatbotData.categoria_id) ? chatbotData.categoria_id.trim() : null;
      const existingCategoriaId = isValidUUID(editingChatbot?.categoria_id) ? String(editingChatbot?.categoria_id).trim() : null;

      // IMPORTANTE: Só é "edição" quando existe um ID UUID válido.
      // Quando abrimos o modal a partir de uma pasta, podemos ter um "draft" com categoria_id pré-selecionada (sem id).
      const isEditingExisting = isValidUUID(editingChatbot?.id);

      const categoriaIdToSave = isEditingExisting
        ? (incomingCategoriaId ?? existingCategoriaId)
        : incomingCategoriaId;

      // Saldo deve sempre refletir o pacote selecionado (bbs_incluidos - consumo histórico)
      // Isso evita casos em que o chatbot fica com saldo 0/bloqueado após editar e manter o mesmo pacote.
      let saldoBBs = chatbotData.saldo_bbs ?? 0;

      if (selectedPacoteId) {
        const consumedBBs = Number(editingChatbot?.bbs_consumidos ?? 0);
        let packageTotal = Number(editingChatbot?.pacote?.bbs_incluidos ?? 0);

        try {
          const { data: pacoteData, error: pacoteError } = await supabase
            .from('pacotes')
            .select('bbs_incluidos')
            .eq('id', selectedPacoteId)
            .maybeSingle();

          if (pacoteError) throw pacoteError;
          if (pacoteData?.bbs_incluidos != null) {
            packageTotal = Number(pacoteData.bbs_incluidos);
          }
        } catch (e) {
          console.warn('[SAVE] Erro ao buscar BBs do pacote:', e);
        }

        if (packageTotal > 0) {
          saldoBBs = Math.max(0, Math.round(packageTotal - Math.ceil(consumedBBs)));
          console.log('[SAVE] Saldo calculado pelo pacote:', { packageTotal, consumedBBs, saldoBBs });
        }
      }

      const bloqueado = Number(saldoBBs ?? 0) <= 0;

      const cleanData = {
        ...chatbotData,
        categoria_id: categoriaIdToSave,
        usuario_id: user?.tipo === 'admin'
          ? (isValidUUID(chatbotData.usuario_id) ? chatbotData.usuario_id.trim() : null)
          : user?.id,
        pacote_id: selectedPacoteId,
        saldo_bbs: saldoBBs,
        bloqueado,
        icone_url: (chatbotData.icone_url?.trim() && chatbotData.icone_url.trim() !== '' && chatbotData.icone_url.trim() !== 'undefined') ? chatbotData.icone_url.trim() : null,
        url_base: (chatbotData.url_base?.trim() && chatbotData.url_base.trim() !== '' && chatbotData.url_base.trim() !== 'undefined') ? chatbotData.url_base.trim() : null,
        nome: chatbotData.nome?.trim() || '',
        system_prompt: chatbotData.system_prompt?.trim() || '',
        // Persistir configuração de popup/estender iframe tanto no campo dedicado quanto no JSON de config
        estender_iframe: Boolean(
          chatbotData.estender_iframe ?? chatbotData.iframe_config?.extendEnabled ?? false
        ),
      }

      // Validações críticas
      if (!cleanData.nome || !cleanData.system_prompt || !cleanData.usuario_id) {
        toast({
          title: "Erro",
          description: "Nome, prompt do sistema e usuário são obrigatórios",
          variant: "destructive",
        })
        return
      }

      console.log('[SAVE] Dados limpos e validados:', cleanData);

      // isEditingExisting já foi calculado acima (antes do cleanData) para garantir preservação de pasta

      let savedChatbot: any;

      // CRÍTICO: Salvar em UMA ÚNICA chamada ao banco para evitar perda de contexto RLS entre requests
      const targetChatbotId = isEditingExisting ? editingChatbot!.id : null;

      console.log('[SAVE] Salvando via RPC save_chatbot:', {
        isEditingExisting,
        targetChatbotId,
        currentUserId: user.id,
      });

      const { data: savedRows, error: saveError } = await (supabase as any).rpc('save_chatbot', {
        p_user_id: user.id,
        p_chatbot_id: targetChatbotId,
        p_payload: cleanData,
      });

      if (saveError) {
        console.error('[SAVE ERRO] save_chatbot RPC falhou:', saveError);
        throw new Error(saveError.message || 'Erro ao salvar chatbot');
      }

      // CRÍTICO: A RPC retorna um array (SETOF), extrair o primeiro elemento
      const savedRow = Array.isArray(savedRows) ? savedRows[0] : savedRows;

      if (!savedRow?.id) {
        console.error('[SAVE ERRO] Nenhuma linha retornada:', savedRows);
        throw new Error('Atualização não aplicada (nenhuma linha afetada).');
      }

      console.log('[SAVE] Dados salvos com sucesso:', savedRow);

      savedChatbot = {
        ...savedRow,
        modos: (savedRow.modos as any) || { inicio: true, conversa: true, ajuda: true },
        iframe_config:
          (savedRow.iframe_config as any) ||
          ({ allowedModes: ['conversa'], defaultMode: 'conversa', extendEnabled: false } as any),
        response_format: (savedRow.response_format as any) || { markdown: true, links: true },
        about_config: savedRow.about_config || { description: '', subtitle: '', specialties: [], functionalities: [] },
        custom_suggestions: savedRow.custom_suggestions || [],
      };

      if (isEditingExisting) {
        console.log('[SAVE] ✅ Chatbot atualizado com sucesso:', savedChatbot.id);

        // CRÍTICO: Atualizar estado local IMEDIATAMENTE para manter chatbot visível
        setChatbots((prev) => prev.map((c) => (c.id === savedChatbot.id ? savedChatbot : c)));

        // CRÍTICO: Atualizar editingChatbot para manter preview visível
        setEditingChatbot(savedChatbot);

        toast({
          title: '✅ Sucesso',
          description: 'Chatbot atualizado! O modal permanece aberto para continuar editando.',
        });
      } else {
        console.log('[SAVE] ✅ Chatbot criado com sucesso! ID:', savedChatbot.id);

        // Adicionar à lista local
        setChatbots((prev) => [savedChatbot, ...prev]);

        toast({
          title: '✅ Sucesso',
          description: 'Chatbot criado com sucesso e já está visível!',
        });
      }
      // Fechar modal apenas para NOVOS chatbots
      // Para edições, manter aberto para continuar configurando
      if (!isEditingExisting) {
        console.log('[SAVE] Fechando modal (novo chatbot criado)...')
        setModalOpen(false)
        setEditingChatbot(undefined)
      } else {
        console.log('[SAVE] Modal permanece aberto para continuar editando...')
      }
      
      // Refresh completo dos dados para garantir sincronia (sem fechar modal para edições)
      console.log('[SAVE] Atualizando lista completa...')
      await fetchChatbots()
      
      console.log('[SAVE] ✅✅✅ PROCESSO COMPLETO - Chatbot salvo e lista atualizada!')
      
    } catch (error: any) {
      console.error('[SAVE ERRO CRÍTICO]', error)
      toast({
        title: "❌ Erro ao Salvar",
        description: error.message || "Erro desconhecido ao salvar chatbot",
        variant: "destructive",
      })
    }
  }

  const filteredChatbots = chatbots.filter(chatbot =>
    chatbot.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    chatbot.categoria?.nome?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    chatbot.usuario?.nome?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Criar objeto com TODAS as categorias (mesmo as vazias)
  const allCategoriesMap: Record<string, { id: string; nome: string; chatbots: Chatbot[] }> = {};
  
  // Primeiro, adicionar todas as categorias cadastradas (admin verá todas; usuário pode ver apenas as suas via RLS)
  categorias.forEach(categoria => {
    allCategoriesMap[categoria.id] = {
      id: categoria.id,
      nome: categoria.nome,
      chatbots: []
    };
  });
  
  // "Sem Categoria" será criado apenas se houver chatbots sem categoria
  // (não criar antecipadamente como pasta vazia)
  
  // Garantir que categorias presentes nos chatbots visíveis também existam no mapa
  // (importante para usuários comuns quando RLS não permite listar todas as categorias)
  filteredChatbots.forEach(cb => {
    if (cb.categoria_id && !allCategoriesMap[cb.categoria_id]) {
      allCategoriesMap[cb.categoria_id] = {
        id: cb.categoria_id,
        nome: cb.categoria?.nome || 'Categoria atribuída',
        chatbots: []
      };
    }
  });
  filteredChatbots.forEach(chatbot => {
    if (chatbot.categoria_id && allCategoriesMap[chatbot.categoria_id]) {
      // Chatbot tem categoria válida
      allCategoriesMap[chatbot.categoria_id].chatbots.push(chatbot);
    } else {
      // Chatbot sem categoria - criar "Sem Categoria" se não existir
      if (!allCategoriesMap['sem-categoria']) {
        allCategoriesMap['sem-categoria'] = {
          id: 'sem-categoria',
          nome: 'Sem Categoria',
          chatbots: []
        };
      }
      allCategoriesMap['sem-categoria'].chatbots.push(chatbot);
    }
  });

  const categoryGroups = Object.values(allCategoriesMap).sort((a, b) => {
    // "Sem Categoria" sempre por último
    if (a.id === 'sem-categoria') return 1;
    if (b.id === 'sem-categoria') return -1;
    return a.nome.localeCompare(b.nome);
  });

  const handleCategoryClick = (categoryId: string, categoryName: string) => {
    setSelectedCategory({ id: categoryId, nome: categoryName });
  };

  const handleBackToCategories = () => {
    setSelectedCategory(null);
  };

  // Se uma categoria está selecionada, mostrar apenas ela
  if (selectedCategory) {
    const categoryData = allCategoriesMap[selectedCategory.id];
    const categoryBots = categoryData?.chatbots || [];

    const isSemCategoriaView = selectedCategory.id === 'sem-categoria';
    
    return (
      <div className="space-y-6">
        {/* Header com gradiente e animação */}
        <div className="relative overflow-hidden rounded-xl border bg-gradient-to-r from-primary/10 via-primary/5 to-background p-8">
          <div className="absolute inset-0 bg-grid-white/10 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.5))]" />
          <div className="relative">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleBackToCategories} 
              className="mb-4 gap-2 hover:gap-3 transition-all"
            >
              <FolderOpen className="w-4 h-4" />
              Voltar às Pastas
            </Button>
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-primary/20 rounded-lg backdrop-blur-sm">
                    <Folder className="w-8 h-8 text-primary" />
                  </div>
                  <div>
                    <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
                      {selectedCategory.nome}
                    </h1>
                    <p className="text-muted-foreground mt-1">
                      {categoryBots.length} {categoryBots.length === 1 ? 'chatbot' : 'chatbots'}
                      {isSemCategoriaView ? ' sem pasta atribuída' : ' nesta pasta'}
                    </p>
                  </div>
                </div>
                {/* Guia dinâmico */}
                <div className="mt-4 p-4 bg-background/80 backdrop-blur-sm border rounded-lg max-w-2xl">
                  <p className="text-sm text-muted-foreground">
                    💡 <strong>Dica:</strong> {categoryBots.length === 0 
                      ? (isSemCategoriaView 
                          ? 'Não há chatbots sem pasta. Todos os seus chatbots estão organizados em pastas.'
                          : 'Esta pasta está vazia. Crie um novo chatbot ou mova chatbots existentes para cá.')
                      : (isSemCategoriaView
                          ? 'Mova estes chatbots para uma pasta usando o menu de cada card.'
                          : 'Clique em qualquer chatbot para conversar, ver logs ou editar configurações.')}
                  </p>
                </div>
              </div>
              {!isSemCategoriaView && user?.tipo === 'admin' && (
                <Button onClick={handleCreateChatbot} size="lg" className="gap-2 shadow-lg">
                  <Plus className="w-5 h-5" />
                  Novo Chatbot
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={isSemCategoriaView ? "Buscar chatbots sem pasta..." : "Buscar nesta pasta..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {categoryBots.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 auto-rows-fr items-stretch">
          {categoryBots.map((chatbot) => (
            <ChatbotCard
              key={chatbot.id}
              chatbot={chatbot}
              categorias={user?.tipo === 'admin' ? categorias : []}
              onEdit={handleEditChatbot}
              onChat={handleChatWithBot}
              onPermissions={user?.tipo === 'admin' ? handlePermissions : undefined}
              onLogs={user?.tipo === 'admin' ? handleLogs : undefined}
              onCopyIframe={handleCopyIframe}
              onIntegrationSettings={user?.tipo === 'admin' ? handleIntegrationSettings : undefined}
              onMoveToCategory={user?.tipo === 'admin' ? handleMoveToCategory : undefined}
              onRecharge={handleRecharge}
              onStats={handleStats}
              isAdmin={user?.tipo === 'admin'}
              canEdit={user?.tipo === 'admin'}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 border rounded-lg">
          <Bot className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">
            {isSemCategoriaView ? 'Nenhum chatbot sem pasta' : 'Nenhum chatbot nesta pasta'}
          </h3>
          <p className="text-muted-foreground mb-4">
            {searchTerm 
              ? 'Tente ajustar sua busca' 
              : (isSemCategoriaView 
                  ? 'Todos os chatbots estão organizados em pastas' 
                  : 'Adicione chatbots a esta pasta')}
          </p>
        </div>
      )}

        <ChatbotModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingChatbot(undefined);
          }}
          chatbot={editingChatbot}
          categorias={categorias}
          onSave={handleModalSave}
          isAdmin={user?.tipo === 'admin'}
        />

        {activeChatbot && (
          <ChatbotChat
            isOpen={chatModalOpen}
            onClose={() => {
              setChatModalOpen(false);
              setActiveChatbot(undefined);
            }}
            chatbot={activeChatbot}
          />
        )}

        {permissionsChatbot && user?.tipo === 'admin' && (
          <PermissionsModal
            isOpen={permissionsModalOpen}
            onClose={() => {
              setPermissionsModalOpen(false);
              setPermissionsChatbot(undefined);
            }}
            chatbot={permissionsChatbot}
          />
        )}

        {logsChatbot && (
          <EnhancedChatbotLogs
            isOpen={logsModalOpen}
            onClose={() => {
              setLogsModalOpen(false);
              setLogsChatbot(undefined);
            }}
            chatbot={logsChatbot}
          />
        )}

        <N8nIntegrationModal
          isOpen={n8nModalOpen}
          onClose={() => { setN8nModalOpen(false); setN8nChatbot(null); }}
          chatbot={n8nChatbot}
          onSaved={(updated) => {
            setChatbots(prev => prev.map(c => c.id === updated.id ? { ...c, ...updated } : c));
          }}
        />

        {rechargeChatbot && (
          <RechargeModal
            isOpen={rechargeModalOpen}
            onClose={() => { setRechargeModalOpen(false); setRechargeChatbot(null); }}
            chatbot={rechargeChatbot}
            onSuccess={handleRechargeSuccess}
          />
        )}

        {statsChatbot && (
          <ChatbotStatsModal
            isOpen={statsModalOpen}
            onClose={() => { setStatsModalOpen(false); setStatsChatbot(null); }}
            chatbot={statsChatbot}
          />
        )}
      </div>
    );
  }

  // Vista principal de categorias
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gestão de Chatbots</h1>
          <p className="text-muted-foreground">
            {user?.tipo === 'admin' 
              ? 'Gerencie todos os chatbots do sistema'
              : 'Gerencie seus chatbots'
            }
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user?.tipo === 'admin' && (
            <>
              <Button variant="outline" onClick={() => setCategoryManagerOpen(true)} className="gap-2">
                <Settings2 className="w-4 h-4" />
                Gerenciar Pastas
              </Button>
              <Button onClick={handleCreateChatbot} className="gap-2">
                <Plus className="w-4 h-4" />
                Novo Chatbot
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar chatbots..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {/* Guia de boas-vindas */}
      <div className="relative overflow-hidden rounded-xl border bg-gradient-to-br from-primary/5 via-background to-primary/5 p-6">
        <div className="relative space-y-2">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            Organize seus Chatbots por Categoria
          </h2>
          <p className="text-sm text-muted-foreground">
            Suas pastas estão listadas abaixo. Use "Gerenciar Pastas" para criar, editar ou eliminar pastas.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-40 bg-muted animate-pulse rounded-xl" />
          ))
        ) : categoryGroups.length > 0 ? (
          categoryGroups.map((group) => {
            const isEmpty = group.chatbots.length === 0;
            const isSemCategoria = group.id === 'sem-categoria';
            
            return (
              <button
                key={group.id}
                onClick={() => handleCategoryClick(group.id, group.nome)}
                className={`
                  group relative overflow-hidden rounded-xl border-2 p-6 text-left
                  transition-all duration-300 hover:shadow-xl hover:scale-[1.02]
                  ${isEmpty && !isSemCategoria 
                    ? 'border-dashed border-muted-foreground/30 hover:border-primary/50 bg-muted/20' 
                    : 'border-border hover:border-primary/50 bg-card'
                  }
                `}
              >
                {/* Background gradient on hover */}
                <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/0 to-primary/0 group-hover:from-primary/5 group-hover:to-primary/10 transition-all duration-300" />
                
                <div className="relative space-y-4">
                  <div className="flex items-start justify-between">
                    <div className={`
                      p-3 rounded-lg transition-all duration-300
                      ${isEmpty && !isSemCategoria
                        ? 'bg-muted group-hover:bg-primary/20' 
                        : 'bg-primary/10 group-hover:bg-primary/20'
                      }
                    `}>
                      {isSemCategoria ? (
                        <Folder className="h-8 w-8 text-muted-foreground group-hover:text-primary transition-colors" />
                      ) : (
                        <FolderOpen className="h-8 w-8 text-primary transition-all duration-300 group-hover:scale-110" />
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-2xl font-bold text-primary">{group.chatbots.length}</span>
                      <span className="text-xs text-muted-foreground">
                        {group.chatbots.length === 1 ? 'chatbot' : 'chatbots'}
                      </span>
                    </div>
                  </div>
                  
                  <div>
                    <h3 className="font-semibold text-lg mb-1 group-hover:text-primary transition-colors">
                      {group.nome}
                    </h3>
                    {isEmpty && !isSemCategoria && (
                      <p className="text-xs text-muted-foreground italic">
                        Pasta vazia - clique para adicionar chatbots
                      </p>
                    )}
                    {isSemCategoria && (
                      <p className="text-xs text-muted-foreground italic">
                        Chatbots sem pasta atribuída
                      </p>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm text-muted-foreground group-hover:text-primary transition-colors">
                    <span>{isSemCategoria ? 'Ver chatbots' : 'Abrir pasta'}</span>
                    <FolderOpen className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="text-center py-12 border rounded-lg">
            <Bot className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nenhum chatbot encontrado</h3>
            <p className="text-muted-foreground mb-4">
              {searchTerm ? 'Tente ajustar sua busca' : 'Comece criando seu primeiro chatbot'}
            </p>
            {!searchTerm && (
              <Button onClick={handleCreateChatbot} className="gap-2">
                <Plus className="w-4 h-4" />
                Criar Chatbot
              </Button>
            )}
          </div>
        )}
      </div>

      <ChatbotModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingChatbot(undefined);
        }}
        chatbot={editingChatbot}
        categorias={categorias}
        onSave={handleModalSave}
        isAdmin={user?.tipo === 'admin'}
      />

      {activeChatbot && (
        <ChatbotChat
          isOpen={chatModalOpen}
          onClose={() => {
            setChatModalOpen(false);
            setActiveChatbot(undefined);
          }}
          chatbot={activeChatbot}
        />
      )}

      {permissionsChatbot && user?.tipo === 'admin' && (
        <PermissionsModal
          isOpen={permissionsModalOpen}
          onClose={() => {
            setPermissionsModalOpen(false);
            setPermissionsChatbot(undefined);
          }}
          chatbot={permissionsChatbot}
        />
      )}

      {logsChatbot && (
        <EnhancedChatbotLogs
          isOpen={logsModalOpen}
          onClose={() => {
            setLogsModalOpen(false);
            setLogsChatbot(undefined);
          }}
          chatbot={logsChatbot}
        />
      )}

      <CategoryManager
        isOpen={categoryManagerOpen}
        onClose={() => setCategoryManagerOpen(false)}
        categorias={categorias}
        onRefresh={fetchCategorias}
      />
    </div>
  );
}
