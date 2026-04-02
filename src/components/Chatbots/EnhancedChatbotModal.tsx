import { useState, useEffect, useRef } from 'react';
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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import { Upload, Bot, Eye, Settings, Palette, MessageSquare, HelpCircle, Home, X, Plus, Image as ImageIcon, Copy, Check, Download, FileUp } from 'lucide-react';
import ChatbotContentEditor from './ChatbotContentEditor';
import ChatbotStyleEditor from './ChatbotStyleEditor';
import ChatbotIframeWidget from './ChatbotIframeWidget';
import { exportChatbotsToCSV, downloadCSV, parseCSVFile, type ChatbotCSVData } from '@/utils/csvUtils';
import {
  buildEmbedUrl,
  buildInlineUrl,
  buildPublicEmbedUrl,
  buildPublicTestUrl,
  buildPublicInlineEmbedCode,
  buildPublicInlineUrl,
  buildPublicWidgetEmbedCode,
  getPublicEmbedOrigin,
} from '@/utils/embed';

interface StyleConfig {
  position: 'bottom-right' | 'bottom-left';
  offset: { x: number; y: number };
  iconStyle: 'circular' | 'square';
  iconSize: number;
  iconAnimation: 'pulse' | 'bounce' | 'float' | 'none' | 'spin' | 'ping' | 'wiggle' | 'shake' | 'glow';
  openAnimation: 'fade' | 'slide' | 'scale';
  borderWidth: number;
  animationSpeed?: 'slow' | 'medium' | 'fast';
  theme: 'light' | 'dark' | 'auto';
  backgroundTransparent?: boolean;
  removeShadow?: boolean;
  borderRadius?: number; // 0-50 para controle único de arredondamento
  colors: {
    header: string;
    messageBackground: string;
    text: string;
  };
}

interface EnhancedChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatbot?: any;
  categorias: Array<{ id: string; nome: string }>;
  onSave: (chatbotData: any) => void;
  isAdmin?: boolean;
}

interface Usuario {
  id: string;
  nome: string;
  email: string;
}

interface Pacote {
  id: string;
  nome: string;
  tipo: string;
  bbs_incluidos: number;
}

export default function EnhancedChatbotModal({
  isOpen,
  onClose,
  chatbot,
  categorias,
  onSave,
  isAdmin = false
}: EnhancedChatbotModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [pacotes, setPacotes] = useState<Pacote[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [iframeCopied, setIframeCopied] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const styleTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastChatbotIdRef = useRef<string | null>(null);
  const lastChatbotHashRef = useRef<string | null>(null);
  const formInitializedRef = useRef(false);
  
  const [formData, setFormData] = useState<{
    nome: string;
    icone_url: string;
    categoria_id: string;
    system_prompt: string;
    url_base: string;
    usuario_id: string;
    pacote_id: string;
    temperatura: number;
    modos: {
      inicio: boolean;
      conversa: boolean;
      ajuda: boolean;
    };
    iframe_config: {
      allowedModes: string[];
      defaultMode: string;
      extendEnabled: boolean;
      autoGreeting: boolean;
      greetingType: 'inline' | 'balloon' | 'highlight';
      customGreetingText: string;
      showGreetingAvatar: boolean;
      showSuggestions: boolean;
    };
    response_format: {
      markdown: boolean;
      links: boolean;
    };
    modo_conteudos: {
      inicio: string;
      ajuda: string;
      conversa: string;
    };
    n8n_endpoint_url: string | null;
    style_config: StyleConfig;
    about_config: {
      description: string;
      subtitle: string;
      specialties: string[];
      functionalities: string[];
    };
    custom_suggestions: string[];
  }>({
    nome: '',
    icone_url: '',
    categoria_id: '',
    system_prompt: '',
    url_base: '',
    usuario_id: '',
    pacote_id: '',
    temperatura: 0.7,
    modos: {
      inicio: true,
      conversa: true,
      ajuda: true
    },
    iframe_config: {
      allowedModes: ['conversa'],
      defaultMode: 'conversa',
      extendEnabled: false,
      autoGreeting: false,
      greetingType: 'balloon',
      customGreetingText: '',
      showGreetingAvatar: true,
      showSuggestions: true
    },
    response_format: {
      markdown: true,
      links: true
    },
    modo_conteudos: {
      inicio: '',
      ajuda: '',
      conversa: ''
    },
    n8n_endpoint_url: '',
    style_config: {
      position: 'bottom-right' as const,
      offset: { x: 20, y: 20 },
      iconStyle: 'circular' as const,
      iconSize: 60,
      iconAnimation: 'pulse' as const,
      openAnimation: 'fade' as const,
      borderWidth: 0,
      animationSpeed: 'medium' as const,
      theme: 'auto' as const,
      backgroundTransparent: false,
      removeShadow: false,
      borderRadius: 8,
      colors: {
        header: '#3CB351',
        messageBackground: '#F8F9FA',
        text: '#1A1A1A'
      }
    },
    about_config: {
      description: '',
      subtitle: '',
      specialties: [],
      functionalities: []
    },
    custom_suggestions: []
  });

  const [widgetExpanded, setWidgetExpanded] = useState(false);
  const [iframeWidgetExpanded, setIframeWidgetExpanded] = useState(false);

  // CRÍTICO: Reset refs quando modal fecha
  useEffect(() => {
    if (!isOpen) {
      lastChatbotIdRef.current = null;
      lastChatbotHashRef.current = null;
      formInitializedRef.current = false;
    }
  }, [isOpen]);

  useEffect(() => {
    // CRÍTICO: Inicializar/sincronizar form baseado no estado do chatbot
    const currentChatbotId = chatbot?.id || null;
    
    // Criar hash dos dados do chatbot para detectar mudanças após salvar
    const chatbotHash = chatbot?.id ? JSON.stringify({
      about: chatbot.about_config,
      sugg: chatbot.custom_suggestions,
      updated: chatbot.atualizado_em
    }) : null;
    
    const idChanged = lastChatbotIdRef.current !== currentChatbotId;
    const dataChanged = chatbotHash !== lastChatbotHashRef.current && lastChatbotHashRef.current !== null;
    const needsInit = !formInitializedRef.current || idChanged;
    
    // Atualizar refs
    lastChatbotIdRef.current = currentChatbotId;
    lastChatbotHashRef.current = chatbotHash;
    
    if (!needsInit && !dataChanged) {
      console.log('[MODAL] Nenhuma mudança detectada para:', currentChatbotId);
      return;
    }
    
    // Se apenas dados mudaram (após salvar), sincronizar apenas about_config e custom_suggestions
    if (!needsInit && dataChanged && chatbot?.id) {
      console.log('[MODAL] Sincronizando about_config/custom_suggestions após save');
      setFormData(prev => ({
        ...prev,
        about_config: chatbot.about_config || { description: '', subtitle: '', specialties: [], functionalities: [] },
        custom_suggestions: chatbot.custom_suggestions || []
      }));
      return;
    }
    
    console.log('[MODAL] Inicializando form para chatbot:', currentChatbotId);
    formInitializedRef.current = true;
    
    // Chatbot existente - carregar todos os dados
    if (chatbot?.id) {
      setFormData({
        nome: chatbot.nome || '',
        icone_url: chatbot.icone_url || '',
        categoria_id: chatbot.categoria_id || '',
        system_prompt: chatbot.system_prompt || '',
        url_base: chatbot.url_base || '',
        usuario_id: chatbot.usuario_id || '',
        pacote_id: chatbot.pacote_id || '',
        temperatura: chatbot.temperatura || 0.7,
        modos: {
          inicio: chatbot.modos?.inicio ?? true,
          conversa: chatbot.modos?.conversa ?? true,
          ajuda: chatbot.modos?.ajuda ?? true
        },
        iframe_config: {
          allowedModes: chatbot.iframe_config?.allowedModes || ['conversa'],
          defaultMode: chatbot.iframe_config?.defaultMode || 'conversa',
          extendEnabled: chatbot.iframe_config?.extendEnabled || false,
          autoGreeting: chatbot.iframe_config?.autoGreeting || false,
          greetingType: chatbot.iframe_config?.greetingType || 'balloon',
          customGreetingText: chatbot.iframe_config?.customGreetingText || '',
          showGreetingAvatar: chatbot.iframe_config?.showGreetingAvatar ?? true,
          showSuggestions: chatbot.iframe_config?.showSuggestions ?? true
        },
        response_format: {
          markdown: chatbot.response_format?.markdown ?? true,
          links: chatbot.response_format?.links ?? true
        },
        modo_conteudos: {
          inicio: chatbot.modo_conteudos?.inicio || '',
          ajuda: chatbot.modo_conteudos?.ajuda || '',
          conversa: chatbot.modo_conteudos?.conversa || ''
        },
        n8n_endpoint_url: chatbot.n8n_endpoint_url || '',
        style_config: {
          position: chatbot.style_config?.position || 'bottom-right',
          offset: chatbot.style_config?.offset || { x: 20, y: 20 },
          iconStyle: chatbot.style_config?.iconStyle || 'circular',
          iconSize: chatbot.style_config?.iconSize || 60,
          iconAnimation: chatbot.style_config?.iconAnimation || 'pulse',
          openAnimation: chatbot.style_config?.openAnimation || 'fade',
          borderWidth: chatbot.style_config?.borderWidth || 0,
          animationSpeed: chatbot.style_config?.animationSpeed || 'medium',
          theme: chatbot.style_config?.theme || 'auto',
          backgroundTransparent: chatbot.style_config?.backgroundTransparent || false,
          removeShadow: chatbot.style_config?.removeShadow || false,
          borderRadius: chatbot.style_config?.borderRadius || 8,
          colors: chatbot.style_config?.colors || {
            header: '#3CB351',
            messageBackground: '#F8F9FA',
            text: '#1A1A1A'
          }
        },
        about_config: {
          description: chatbot.about_config?.description || '',
          subtitle: chatbot.about_config?.subtitle || '',
          specialties: chatbot.about_config?.specialties || [],
          functionalities: chatbot.about_config?.functionalities || []
        },
        custom_suggestions: chatbot.custom_suggestions || []
      });
      setImagePreview(chatbot.icone_url || '');
    } else {
      // Novo chatbot - reseta form mas preserva categoria_id se fornecida (pré-selecionada)
      const preSelectedCategoryId = chatbot?.categoria_id || '';
      console.log('[MODAL] Novo chatbot com categoria pré-selecionada:', preSelectedCategoryId);
      
      setFormData({
        nome: '',
        icone_url: '',
        categoria_id: preSelectedCategoryId,
        system_prompt: '',
        url_base: '',
        usuario_id: isAdmin ? '' : user?.id || '',
        pacote_id: '',
        temperatura: 0.7,
        modos: {
          inicio: true,
          conversa: true,
          ajuda: true
        },
        iframe_config: {
          allowedModes: ['conversa'],
          defaultMode: 'conversa',
          extendEnabled: false,
          autoGreeting: false,
          greetingType: 'balloon',
          customGreetingText: '',
          showGreetingAvatar: true,
          showSuggestions: true
        },
        response_format: {
          markdown: true,
          links: true
        },
        modo_conteudos: {
          inicio: '',
          ajuda: '',
          conversa: ''
        },
        n8n_endpoint_url: '',
        style_config: {
          position: 'bottom-right' as const,
          offset: { x: 20, y: 20 },
          iconStyle: 'circular' as const,
          iconSize: 60,
          iconAnimation: 'pulse' as const,
          openAnimation: 'fade' as const,
          borderWidth: 0,
          animationSpeed: 'medium' as const,
          theme: 'auto' as const,
          backgroundTransparent: false,
          removeShadow: false,
          borderRadius: 8,
          colors: {
            header: '#3CB351',
            messageBackground: '#F8F9FA',
            text: '#1A1A1A'
          }
        },
        about_config: {
          description: '',
          subtitle: '',
          specialties: [],
          functionalities: []
        },
        custom_suggestions: []
      });
      setImagePreview('');
      setImageFile(null);
    }

    if (isAdmin) {
      fetchUsuarios();
    }
    
    // Sempre buscar pacotes para seleção
    fetchPacotes();
  }, [chatbot, isAdmin, user?.id, isOpen]);

  const fetchUsuarios = async () => {
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, nome, email')
        .eq('ativo', true)
        .order('nome');

      if (error) throw error;
      setUsuarios(data || []);
    } catch (error) {
      console.error('Error fetching usuarios:', error);
    }
  };

  const fetchPacotes = async () => {
    try {
      const { data, error } = await supabase
        .from('pacotes')
        .select('id, nome, tipo, bbs_incluidos')
        .eq('ativo', true)
        .order('tipo');

      if (error) throw error;
      setPacotes(data || []);
    } catch (error) {
      console.error('Error fetching pacotes:', error);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validar tipo de arquivo
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      toast({
        title: "Erro",
        description: "Formato de arquivo não suportado. Use JPG, PNG, GIF, WebP ou SVG.",
        variant: "destructive",
      });
      return;
    }

    // Validar tamanho (5MB máximo)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "Erro", 
        description: "Arquivo muito grande. Máximo 5MB permitido.",
        variant: "destructive",
      });
      return;
    }

    setIconFile(file);
    
    // Criar preview
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setImagePreview(result);
      setFormData(prev => ({ ...prev, icone_url: result }));
      // Trigger iframe update with new icon
      setIframeKey(prev => prev + 1);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validações mais rigorosas
    if (!formData.nome?.trim()) {
      toast({
        title: "Erro",
        description: "Nome do chatbot é obrigatório",
        variant: "destructive",
      })
      return
    }

    if (!formData.system_prompt?.trim()) {
      toast({
        title: "Erro",
        description: "System prompt é obrigatório",
        variant: "destructive",
      })
      return
    }

    if (isAdmin && !formData.usuario_id?.trim()) {
      toast({
        title: "Erro",
        description: "Selecione um usuário para associar o chatbot",
        variant: "destructive",
      })
      return
    }

    setLoading(true)

    try {
      let iconUrl = formData.icone_url

      // Upload do ícone se necessário
      if (iconFile) {
        console.log('Uploading icon file...')
        
        const fileExt = iconFile.name.split('.').pop()
        const fileName = `chatbot-icons/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('chatbot-assets')
          .upload(fileName, iconFile, {
            cacheControl: '3600',
            upsert: false
          })

        if (uploadError) {
          console.error('Upload error:', uploadError)
          throw new Error('Erro ao fazer upload do ícone: ' + uploadError.message)
        }

        const { data: { publicUrl } } = supabase.storage
          .from('chatbot-assets')
          .getPublicUrl(uploadData.path)
        
        iconUrl = publicUrl
        console.log('Icon uploaded successfully:', iconUrl)
      }

      // Preparar dados limpos - NUNCA enviar strings vazias como UUID
      const cleanData = {
        ...formData,
        icone_url: iconUrl || null,
        categoria_id: formData.categoria_id?.trim() || null,
        usuario_id: formData.usuario_id?.trim() || null,
        pacote_id: formData.pacote_id?.trim() || null,
        url_base: formData.url_base?.trim() || null,
        nome: formData.nome.trim(),
        system_prompt: formData.system_prompt.trim(),
        // Sincronizar campo dedicado
        estender_iframe: Boolean(formData.iframe_config?.extendEnabled)
      }

      console.log('Saving chatbot with clean data:', cleanData)

      // Chamar função de salvamento 
      await onSave(cleanData)

      // Forçar atualização do preview após salvamento bem-sucedido
      setWidgetKey(prev => prev + 1)
      setIframeKey(prev => prev + 1)
      
      // CRÍTICO: NÃO resetar estado aqui - o componente pai controla
      // O preview deve continuar visível com o chatbot atualizado
      console.log('Chatbot salvo com sucesso, preview atualizado')
      
    } catch (error: any) {
      console.error('Error in handleSubmit:', error)
      toast({
        title: "Erro",
        description: error.message || "Erro ao salvar chatbot",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleModoChange = (modo: string, enabled: boolean) => {
    setFormData(prev => ({
      ...prev,
      modos: {
        ...prev.modos,
        [modo]: enabled
      }
    }));
    
    // Force preview update for modes
    setIframeKey(prev => prev + 1);
    setWidgetKey(prev => prev + 1);
  };

  const handleIframeConfigChange = (key: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      iframe_config: {
        ...prev.iframe_config,
        [key]: value
      }
    }));
    
    // Force preview update for iframe config changes
    setIframeKey(prev => prev + 1);
    setWidgetKey(prev => prev + 1);
  };

  const handleAllowedModesChange = (modo: string, allowed: boolean) => {
    const currentModes = formData.iframe_config.allowedModes;
    let newModes;
    
    if (allowed) {
      newModes = [...currentModes, modo];
    } else {
      newModes = currentModes.filter(m => m !== modo);
      // Se removeu o modo padrão, definir um novo
      if (formData.iframe_config.defaultMode === modo && newModes.length > 0) {
        handleIframeConfigChange('defaultMode', newModes[0]);
      }
    }
    
    handleIframeConfigChange('allowedModes', newModes);
  };

  const handleGenerateContent = async (modo: string, prompt: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('generate-chatbot-content', {
        body: {
          mode: modo,
          prompt: prompt,
          chatbotName: formData.nome,
          systemPrompt: formData.system_prompt
        }
      });

      if (error) throw error;

      setFormData(prev => ({
        ...prev,
        modo_conteudos: {
          ...prev.modo_conteudos,
          [modo]: data.content
        }
      }));
    } catch (error) {
      console.error('Error generating content:', error);
      throw error;
    }
  };

  const handleContentChange = (modo: string, content: string) => {
    setFormData(prev => ({
      ...prev,
      modo_conteudos: {
        ...prev.modo_conteudos,
        [modo]: content
      }
    }));
    
    // Force preview update for content changes
    setIframeKey(prev => prev + 1);
    setWidgetKey(prev => prev + 1);
  };

  const handleStyleChange = (styleConfig: any) => {
    console.log('Style change detected:', styleConfig);
    
    setFormData(prev => ({
      ...prev,
      style_config: styleConfig
    }));
    
    // Force immediate preview update
    setWidgetKey(prev => prev + 1);
    
    // Auto-save if chatbot already exists (with debounce)
    if (chatbot?.id && chatbot.id !== 'preview') {
      if (styleTimeoutRef.current) {
        clearTimeout(styleTimeoutRef.current);
      }
      styleTimeoutRef.current = setTimeout(() => {
        autoSaveStyles(styleConfig);
      }, 500); // Debounce 500ms
    }
  };

  const autoSaveStyles = async (styleConfig: any) => {
    try {
      const { error } = await supabase
        .from('chatbots')
        .update({ style_config: styleConfig })
        .eq('id', chatbot.id);

      if (error) throw error;

      // Force iframe refresh after style update
      setIframeKey(prev => prev + 1);
      setWidgetKey(prev => prev + 1);

      console.log('Styles auto-saved successfully');
    } catch (error) {
      console.error('Error auto-saving styles:', error);
      toast({
        title: "Erro ao salvar",
        description: "Não foi possível salvar as personalizações automaticamente.",
        variant: "destructive"
      });
    }
  };

  const handleCopyIframe = () => {
    if (!previewChatbot?.id || previewChatbot.id === 'preview') {
      toast({
        title: "Aviso",
        description: "Salve o chatbot primeiro para obter o código do iframe",
        variant: "default",
      });
      return;
    }
    
     const iframeCode = buildPublicWidgetEmbedCode(previewChatbot.id);
    
    navigator.clipboard.writeText(iframeCode).then(() => {
      setIframeCopied(true);
      toast({
        title: "Sucesso",
        description: "Código do iframe copiado!",
      });
      setTimeout(() => setIframeCopied(false), 2000);
    }).catch(() => {
      toast({
        title: "Erro",
        description: "Erro ao copiar código",
        variant: "destructive",
      });
    });
  };

  const handleExportCSV = () => {
    try {
      // Criar um chatbot fictício com os dados atuais do formulário para demonstração
      const currentChatbot = {
        nome: formData.nome,
        categoria: { nome: categorias.find(c => c.id === formData.categoria_id)?.nome || '' },
        system_prompt: formData.system_prompt,
        temperatura: formData.temperatura,
        url_base: formData.url_base,
        modos: formData.modos,
        modo_conteudos: formData.modo_conteudos,
        iframe_config: formData.iframe_config,
        response_format: formData.response_format
      };

      const csvContent = exportChatbotsToCSV([currentChatbot]);
      const filename = `chatbot_${formData.nome ? formData.nome.replace(/[^a-zA-Z0-9]/g, '_') : 'export'}_${new Date().toISOString().slice(0, 10)}.csv`;
      
      downloadCSV(csvContent, filename);
      
      toast({
        title: "Exportação concluída",
        description: "Dados do chatbot exportados para CSV com sucesso!",
      });
    } catch (error) {
      console.error('Erro ao exportar CSV:', error);
      toast({
        title: "Erro na exportação", 
        description: "Não foi possível exportar os dados do chatbot.",
        variant: "destructive",
      });
    }
  };

  const handleImportCSV = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      toast({
        title: "Formato inválido",
        description: "Por favor, selecione um arquivo CSV.",
        variant: "destructive",
      });
      return;
    }

    parseCSVFile(file)
      .then((data) => {
        if (data.length === 0) {
          toast({
            title: "Arquivo vazio",
            description: "O arquivo CSV não contém dados válidos.",
            variant: "destructive",
          });
          return;
        }

        // Pegar o primeiro registro do CSV para preencher o formulário
        const chatbotData = data[0];
        
        // Encontrar categoria pelo nome
        let categoriaId = '';
        if (chatbotData.categoria) {
          const categoria = categorias.find(c => 
            c.nome.toLowerCase() === chatbotData.categoria.toLowerCase()
          );
          if (categoria) {
            categoriaId = categoria.id;
          }
        }

        // Preencher formulário com dados importados (mantendo a imagem atual)
        setFormData(prev => ({
          ...prev,
          nome: chatbotData.nome,
          categoria_id: categoriaId,
          system_prompt: chatbotData.system_prompt,
          temperatura: chatbotData.temperatura,
          url_base: chatbotData.url_base,
          modos: {
            inicio: chatbotData.modo_inicio,
            conversa: chatbotData.modo_conversa,
            ajuda: chatbotData.modo_ajuda
          },
          modo_conteudos: {
            inicio: chatbotData.conteudo_inicio,
            ajuda: chatbotData.conteudo_ajuda,
            conversa: chatbotData.conteudo_conversa
          },
          iframe_config: {
            allowedModes: chatbotData.iframe_allowed_modes.split(';').filter(m => m.trim()),
            defaultMode: chatbotData.iframe_default_mode,
            extendEnabled: chatbotData.iframe_extend_enabled,
            autoGreeting: false,
            greetingType: 'balloon',
            customGreetingText: '',
            showGreetingAvatar: true,
            showSuggestions: true
          },
          response_format: {
            markdown: chatbotData.response_markdown,
            links: chatbotData.response_links
          }
          // Nota: icone_url não é alterado para manter a imagem atual
        }));

        toast({
          title: "Importação concluída",
          description: `Dados importados com sucesso! ${data.length > 1 ? `(${data.length} registros encontrados, usando o primeiro)` : ''}`,
        });

        // Limpar input
        if (csvInputRef.current) {
          csvInputRef.current.value = '';
        }
      })
      .catch((error) => {
        console.error('Erro ao importar CSV:', error);
        toast({
          title: "Erro na importação",
          description: error.message || "Não foi possível importar o arquivo CSV.",
          variant: "destructive",
        });
        
        // Limpar input em caso de erro
        if (csvInputRef.current) {
          csvInputRef.current.value = '';
        }
      });
  };

  const handleClose = () => {
    setImageFile(null);
    setImagePreview('');
    setIframeCopied(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  const previewChatbot = {
    id: chatbot?.id || 'preview',
    nome: formData.nome || 'Chatbot sem nome',
    icone_url: imagePreview || formData.icone_url,
    modos: formData.modos,
    modo_conteudos: formData.modo_conteudos,
    system_prompt: formData.system_prompt,
    temperatura: formData.temperatura,
    url_base: formData.url_base,
    iframe_config: formData.iframe_config,
    response_format: formData.response_format,
    style_config: formData.style_config,
    about_config: formData.about_config,
    custom_suggestions: formData.custom_suggestions
  };

  // Real-time updates for all preview modes
  useEffect(() => {
    // Force widget re-render on any form data changes
    setIframeKey(prev => prev + 1)
  }, [formData, imagePreview, iconFile])

  // Ensure ChatbotIframeWidget stays up to date
  const [widgetKey, setWidgetKey] = useState(0);
  
   useEffect(() => {
     console.log('Config change detected - updating preview');
     setWidgetKey(prev => prev + 1);
   }, [
     formData.style_config?.iconSize,
     formData.style_config?.colors?.header,
     formData.style_config?.colors?.messageBackground,
     formData.style_config?.colors?.text,
     formData.style_config?.removeShadow,
     formData.style_config?.borderRadius,
     formData.style_config?.borderWidth,
     formData.style_config?.iconStyle,
     formData.nome,
     imagePreview,
     formData.modos,
     formData.modo_conteudos,
     formData.about_config,
     formData.custom_suggestions
   ])

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-7xl h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 flex-shrink-0 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Bot className="w-5 h-5" />
            {chatbot ? 'Editar Chatbot' : 'Novo Chatbot'}
          </DialogTitle>
          <DialogDescription>
            Configure seu chatbot com preview em tempo real e teste todas as funcionalidades
          </DialogDescription>
        </DialogHeader>

        {/* Container principal com altura fixa - NUNCA quebra */}
        <div className="flex-1 flex gap-4 px-6 pb-6 overflow-hidden" style={{ minHeight: 0, height: 'calc(90vh - 100px)' }}>
          {/* Formulário - scroll interno, altura fixa */}
          <div className="w-1/2 flex flex-col overflow-hidden" style={{ height: '100%' }}>
            <form onSubmit={handleSubmit} className="flex flex-col h-full overflow-hidden">
              <Tabs defaultValue="basic" className="flex flex-col h-full overflow-hidden">
                <TabsList className="grid w-full grid-cols-7 flex-shrink-0 mb-4">
                  <TabsTrigger value="basic">Básico</TabsTrigger>
                  <TabsTrigger value="modos">Modos</TabsTrigger>
                  <TabsTrigger value="content">Conteúdo</TabsTrigger>
                  <TabsTrigger value="style">Estilo</TabsTrigger>
                  <TabsTrigger value="config">Config</TabsTrigger>
                  <TabsTrigger value="iframe">Iframe</TabsTrigger>
                  <TabsTrigger value="incorporacao">🔗</TabsTrigger>
                </TabsList>

                <TabsContent value="basic" className="flex-1 overflow-y-auto pr-3 space-y-4 min-h-0 scrollbar-thin">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="nome">Nome *</Label>
                      <Input
                        id="nome"
                        value={formData.nome}
                        onChange={(e) => setFormData(prev => ({ ...prev, nome: e.target.value }))}
                        placeholder="Nome do chatbot"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="categoria">Categoria</Label>
                      <Select 
                        value={formData.categoria_id}
                        onValueChange={(value) => setFormData(prev => ({ ...prev, categoria_id: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione uma categoria" />
                        </SelectTrigger>
                        <SelectContent>
                          {categorias
                            .filter(categoria => categoria.id && categoria.id.trim() !== '') // Filtrar IDs vazios
                            .map((categoria) => (
                            <SelectItem key={categoria.id} value={categoria.id}>
                              {categoria.nome}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Ícone do Chatbot</Label>
                    <div className="space-y-3">
                      {imagePreview && (
                        <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/50">
                          <div className="w-12 h-12 rounded overflow-hidden flex-shrink-0">
                            <img 
                              src={imagePreview} 
                              alt="Preview"
                              className="w-full h-full object-cover"
                              style={{
                                objectFit: 'cover',
                                objectPosition: 'center'
                              }}
                            />
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-medium">Preview do ícone</p>
                            <p className="text-xs text-muted-foreground">
                              {imageFile ? imageFile.name : 'URL externa'}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setImagePreview('');
                              setImageFile(null);
                              setFormData(prev => ({ ...prev, icone_url: '' }));
                              if (fileInputRef.current) {
                                fileInputRef.current.value = '';
                              }
                            }}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full h-12 gap-2"
                          >
                            <ImageIcon className="w-4 h-4" />
                            Fazer Upload
                          </Button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </div>
                        <div>
                          <Input
                            placeholder="Ou cole URL da imagem"
                            value={!imageFile ? formData.icone_url : ''}
                            onChange={(e) => {
                              if (!imageFile) {
                                setFormData(prev => ({ ...prev, icone_url: e.target.value }));
                                setImagePreview(e.target.value);
                              }
                            }}
                            disabled={!!imageFile}
                          />
                        </div>
                      </div>
                      
                      <p className="text-xs text-muted-foreground">
                        Suporte: JPG, PNG, GIF, WebP, SVG (máx. 5MB). A imagem será otimizada automaticamente.
                      </p>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="space-y-2">
                      <Label htmlFor="usuario">Associar ao Usuário *</Label>
                      <Select 
                        value={formData.usuario_id}
                        onValueChange={(value) => setFormData(prev => ({ ...prev, usuario_id: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione um usuário" />
                        </SelectTrigger>
                        <SelectContent>
                          {usuarios
                            .filter(usuario => usuario.id && usuario.id.trim() !== '') // Filtrar IDs vazios
                            .map((usuario) => (
                            <SelectItem key={usuario.id} value={usuario.id}>
                              {usuario.nome} ({usuario.email})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {/* Package Selection - Required */}
                  <div className="space-y-2">
                    <Label htmlFor="pacote">Pacote *</Label>
                    <Select 
                      value={formData.pacote_id}
                      onValueChange={(value) => setFormData(prev => ({ ...prev, pacote_id: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione um pacote" />
                      </SelectTrigger>
                      <SelectContent>
                        {pacotes
                          .filter(pacote => pacote.id && pacote.id.trim() !== '')
                          .map((pacote) => (
                          <SelectItem key={pacote.id} value={pacote.id}>
                            <div className="flex items-center gap-2">
                              <span className={`px-1.5 py-0.5 text-xs rounded ${
                                pacote.tipo === 'enterprise' ? 'bg-purple-500/20 text-purple-500' :
                                pacote.tipo === 'business' ? 'bg-blue-500/20 text-blue-500' :
                                'bg-green-500/20 text-green-500'
                              }`}>
                                {pacote.tipo.toUpperCase()}
                              </span>
                              <span>{pacote.nome}</span>
                              <span className="text-muted-foreground text-xs">
                                ({pacote.bbs_incluidos.toLocaleString()} BBs)
                              </span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      O chatbot será vinculado a este pacote e consumirá BBs do saldo incluído.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="system_prompt">System Prompt *</Label>
                    <Textarea
                      id="system_prompt"
                      value={formData.system_prompt}
                      onChange={(e) => setFormData(prev => ({ ...prev, system_prompt: e.target.value }))}
                      placeholder="Instruções para o comportamento do chatbot"
                      rows={4}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="url_base">URL Base de Conhecimento</Label>
                    <Input
                      id="url_base"
                      value={formData.url_base}
                      onChange={(e) => setFormData(prev => ({ ...prev, url_base: e.target.value }))}
                      placeholder="URL para buscar contexto adicional"
                    />
                  </div>
                </TabsContent>

                <TabsContent value="modos" className="flex-1 overflow-y-auto pr-3 space-y-4 min-h-0 scrollbar-thin">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="modo-inicio">Modo Início</Label>
                        <p className="text-sm text-muted-foreground">Mensagem de boas-vindas</p>
                      </div>
                      <Switch
                        id="modo-inicio"
                        checked={formData.modos.inicio}
                        onCheckedChange={(checked) => handleModoChange('inicio', checked)}
                      />
                    </div>
                    
                    {formData.modos.inicio && (
                      <Textarea
                        value={formData.modo_conteudos.inicio}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          modo_conteudos: { ...prev.modo_conteudos, inicio: e.target.value }
                        }))}
                        placeholder="Mensagem de boas-vindas personalizada"
                        rows={3}
                      />
                    )}

                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="modo-conversa">Modo Conversa</Label>
                        <p className="text-sm text-muted-foreground">Chat interativo principal</p>
                      </div>
                      <Switch
                        id="modo-conversa"
                        checked={formData.modos.conversa}
                        onCheckedChange={(checked) => handleModoChange('conversa', checked)}
                      />
                    </div>

                    {formData.modos.conversa && (
                      <Textarea
                        value={formData.modo_conteudos.conversa}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          modo_conteudos: { ...prev.modo_conteudos, conversa: e.target.value }
                        }))}
                        placeholder="Mensagem de boas-vindas para o modo conversa. Se vazio, será usado: 'Olá! Estou aqui para ajudar. Como posso te apoiar hoje?'"
                        rows={3}
                        className="mt-2"
                      />
                    )}

                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="modo-ajuda">Modo Ajuda</Label>
                        <p className="text-sm text-muted-foreground">Informações de suporte</p>
                      </div>
                      <Switch
                        id="modo-ajuda"
                        checked={formData.modos.ajuda}
                        onCheckedChange={(checked) => handleModoChange('ajuda', checked)}
                      />
                    </div>

                    {formData.modos.ajuda && (
                      <Textarea
                        value={formData.modo_conteudos.ajuda}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          modo_conteudos: { ...prev.modo_conteudos, ajuda: e.target.value }
                        }))}
                        placeholder="Conteúdo de ajuda personalizado"
                        rows={3}
                      />
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="content" className="flex-1 overflow-y-auto pr-3 space-y-4 min-h-0 scrollbar-thin">
                  <ChatbotContentEditor
                    aboutConfig={formData.about_config}
                    suggestions={formData.custom_suggestions}
                    onAboutChange={(aboutConfig) => setFormData(prev => ({ ...prev, about_config: aboutConfig }))}
                    onSuggestionsChange={(suggestions) => setFormData(prev => ({ ...prev, custom_suggestions: suggestions }))}
                    chatbotName={formData.nome}
                    systemPrompt={formData.system_prompt}
                  />
                </TabsContent>

                <TabsContent value="style" className="flex-1 overflow-y-auto pr-3 min-h-0 scrollbar-thin" style={{ maxHeight: 'calc(100% - 50px)' }}>
                  <div className="space-y-4">
                    <ChatbotStyleEditor
                      styleConfig={formData.style_config}
                      onStyleChange={handleStyleChange}
                    />
                  </div>
                </TabsContent>

                <TabsContent value="config" className="flex-1 overflow-y-auto pr-3 space-y-4 min-h-0 scrollbar-thin">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Temperatura: {formData.temperatura}</Label>
                      <Slider
                        value={[formData.temperatura]}
                        onValueChange={([value]) => setFormData(prev => ({ ...prev, temperatura: value }))}
                        max={2}
                        min={0}
                        step={0.1}
                        className="w-full"
                      />
                      <p className="text-sm text-muted-foreground">
                        Controla a criatividade das respostas (0 = mais preciso, 2 = mais criativo)
                      </p>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Markdown</Label>
                        <p className="text-sm text-muted-foreground">Permitir formatação markdown</p>
                      </div>
                      <Switch
                        checked={formData.response_format.markdown}
                        onCheckedChange={(checked) => 
                          setFormData(prev => ({
                            ...prev,
                            response_format: { ...prev.response_format, markdown: checked }
                          }))
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Links</Label>
                        <p className="text-sm text-muted-foreground">Permitir links clicáveis</p>
                      </div>
                      <Switch
                        checked={formData.response_format.links}
                        onCheckedChange={(checked) => 
                          setFormData(prev => ({
                            ...prev,
                            response_format: { ...prev.response_format, links: checked }
                          }))
                        }
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="iframe" className="flex-1 overflow-y-auto pr-2 space-y-4 min-h-0">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Saudação Automática no Iframe</Label>
                        <p className="text-sm text-muted-foreground">Exibir pop-up com mensagem de boas-vindas ao carregar</p>
                      </div>
                      <Switch
                        checked={formData.iframe_config.autoGreeting}
                        onCheckedChange={(checked) => handleIframeConfigChange('autoGreeting', checked)}
                      />
                    </div>

                    {formData.iframe_config.autoGreeting && (
                      <div className="space-y-4 pl-4 border-l-2 border-primary/20">
                        <div className="space-y-2">
                          <Label>Tipo de Popup de Saudação</Label>
                          <Select
                            value={formData.iframe_config.greetingType}
                            onValueChange={(value: 'inline' | 'balloon' | 'highlight') => handleIframeConfigChange('greetingType', value)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="balloon">🎈 Balão - Com borda e seta</SelectItem>
                              <SelectItem value="inline">📝 Linha Única - Minimalista</SelectItem>
                              <SelectItem value="highlight">✨ Destaque - Com cor de fundo</SelectItem>
                            </SelectContent>
                          </Select>
                          <p className="text-xs text-muted-foreground">
                            Escolha o estilo visual do popup de saudação
                          </p>
                        </div>

                        <div className="space-y-2">
                          <Label>Texto da Saudação</Label>
                          <Input
                            value={formData.iframe_config.customGreetingText}
                            onChange={(e) => handleIframeConfigChange('customGreetingText', e.target.value)}
                            placeholder="Ex: Olá! Como posso ajudar?"
                          />
                          <p className="text-xs text-muted-foreground">
                            Deixe vazio para usar a mensagem do modo conversa
                          </p>
                        </div>

                        <div className="flex items-center justify-between">
                          <div>
                            <Label>Mostrar Avatar no Popup</Label>
                            <p className="text-xs text-muted-foreground">Exibir imagem do chatbot na saudação</p>
                          </div>
                          <Switch
                            checked={formData.iframe_config.showGreetingAvatar}
                            onCheckedChange={(checked) => handleIframeConfigChange('showGreetingAvatar', checked)}
                          />
                        </div>
                      </div>
                    )}

                    {/* Toggle para Sugestões Inteligentes */}
                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Sugestões Inteligentes</Label>
                        <p className="text-sm text-muted-foreground">Exibir botões de sugestão baseados nas funções do chatbot</p>
                      </div>
                      <Switch
                        checked={formData.iframe_config.showSuggestions !== false}
                        onCheckedChange={(checked) => handleIframeConfigChange('showSuggestions', checked)}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Modo Estendido</Label>
                        <p className="text-sm text-muted-foreground">Permitir uso em iframe/embed</p>
                      </div>
                      <Switch
                        checked={formData.iframe_config.extendEnabled}
                        onCheckedChange={(checked) => handleIframeConfigChange('extendEnabled', checked)}
                      />
                    </div>

                    {formData.iframe_config.extendEnabled && (
                      <>
                        <div>
                          <Label className="text-base font-medium">Modos Permitidos no Iframe</Label>
                          <p className="text-sm text-muted-foreground mb-3">Selecione quais modos estarão disponíveis no embed</p>
                          
                          <div className="space-y-2">
                            {[
                              { key: 'inicio', label: 'Início' },
                              { key: 'conversa', label: 'Conversa' },
                              { key: 'ajuda', label: 'Ajuda' }
                            ].map(({ key, label }) => (
                              <div key={key} className="flex items-center justify-between">
                                <Label>{label}</Label>
                                <Switch
                                  checked={formData.iframe_config.allowedModes.includes(key)}
                                  onCheckedChange={(checked) => handleAllowedModesChange(key, checked)}
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        {formData.iframe_config.allowedModes.length > 0 && (
                          <div className="space-y-2">
                            <Label>Modo Padrão</Label>
                            <Select
                              value={formData.iframe_config.defaultMode}
                              onValueChange={(value) => handleIframeConfigChange('defaultMode', value)}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {formData.iframe_config.allowedModes
                                  .filter(mode => mode && mode.trim() !== '') // Filtrar valores vazios
                                  .map((mode) => (
                                  <SelectItem key={mode} value={mode}>
                                    {mode.charAt(0).toUpperCase() + mode.slice(1)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <p className="text-sm text-muted-foreground">
                              Modo que será aberto por padrão no iframe
                            </p>
                          </div>
                        )}
                      </>
                    )}

                    {/* Seção de Iframe para Copiar - sempre visível se chatbot existe */}
                    {(previewChatbot?.id && previewChatbot.id !== 'preview') && (
                      <div className="border-t pt-4">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between">
                            <div>
                              <Label className="font-medium">Código do Iframe para Sites</Label>
                              <p className="text-sm text-muted-foreground">
                                Use este código para incorporar o chatbot em qualquer site:
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  if (previewChatbot?.id && previewChatbot.id !== 'preview') {
                                    window.open(buildPublicTestUrl(previewChatbot.id), '_blank');
                                  } else {
                                    toast({
                                      title: "Aviso",
                                      description: "Salve o chatbot primeiro para testar o iframe",
                                      variant: "default",
                                    });
                                  }
                                }}
                                className="gap-2"
                              >
                                <Eye className="w-4 h-4" />
                                Testar Iframe
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleCopyIframe}
                                className="gap-2"
                              >
                                {iframeCopied ? (
                                  <>
                                    <Check className="w-4 h-4 text-green-600" />
                                    Copiado!
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-4 h-4" />
                                    Copiar Código
                                  </>
                                )}
                              </Button>
                            </div>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3">
                            <code className="block text-xs font-mono whitespace-pre-wrap break-all">
{buildPublicWidgetEmbedCode(previewChatbot.id)}
                            </code>
                          </div>
                          <div className="text-xs text-muted-foreground bg-blue-50 dark:bg-blue-900/20 p-2 rounded">
                            <strong>✨ Funcional:</strong> O chatbot se redimensiona automaticamente — quando minimizado, não bloqueia cliques na página. 
                            <strong>🔒 Seguro:</strong> Iframe isolado e protegido. 
                            <strong>📱 Responsivo:</strong> Se adapta automaticamente ao tamanho.
                            <strong>⚠️ Importante:</strong> Para embeds existentes, recopy o código para obter o redimensionamento automático.
                          </div>
                        </div>
                      </div>
                    )}

                    {(!previewChatbot?.id || previewChatbot.id === 'preview') && (
                      <div className="text-center p-6 bg-muted/50 rounded-lg">
                        <Bot className="w-8 h-8 mx-auto mb-3 opacity-50" />
                        <p className="text-sm font-medium mb-1">Iframe Indisponível</p>
                        <p className="text-xs text-muted-foreground">Salve o chatbot primeiro para gerar o código do iframe</p>
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="incorporacao" className="flex-1 overflow-y-auto pr-2 space-y-4 min-h-0">
                  <div className="space-y-4">
                    <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 bg-blue-100 dark:bg-blue-800 rounded-lg flex items-center justify-center flex-shrink-0">
                          🔗
                        </div>
                        <div>
                          <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
                            Incorporação Direta
                          </h3>
                          <p className="text-sm text-blue-700 dark:text-blue-300 mb-3">
                            Esta funcionalidade gera um código que exibe o chatbot diretamente visível, 
                            sem ícone flutuante, adaptando-se automaticamente ao container onde for inserido.
                          </p>
                          <div className="space-y-2 text-xs text-blue-600 dark:text-blue-400">
                            <div className="flex items-center gap-2">
                              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                              <span>Totalmente responsivo e adaptável</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                              <span>Funciona em qualquer ambiente web</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                              <span>Respeita todas as configurações visuais</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {(previewChatbot?.id && previewChatbot.id !== 'preview') ? (
                      <div className="space-y-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <Label className="font-medium">Código de Incorporação Direta</Label>
                            <p className="text-sm text-muted-foreground">
                              Use este código para incorporar o chatbot diretamente visível em qualquer container:
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                window.open(buildPublicInlineUrl(previewChatbot.id), '_blank');
                              }}
                              className="gap-2"
                            >
                              <Eye className="w-4 h-4" />
                              Testar
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const inlineCode = buildPublicInlineEmbedCode(previewChatbot.id);
                                navigator.clipboard.writeText(inlineCode);
                                toast({
                                  title: "Copiado!",
                                  description: "Código de incorporação copiado para a área de transferência",
                                });
                              }}
                              className="gap-2"
                            >
                              <Copy className="w-4 h-4" />
                              Copiar Código
                            </Button>
                          </div>
                        </div>

                        <div className="bg-muted/50 rounded-lg p-3">
                          <code className="block text-xs font-mono whitespace-pre-wrap break-all">
{buildPublicInlineEmbedCode(previewChatbot.id)}
                          </code>
                        </div>

                        <div className="text-xs text-muted-foreground bg-green-50 dark:bg-green-900/20 p-3 rounded border border-green-200 dark:border-green-800">
                          <div className="space-y-1">
                            <div><strong>✨ Incorporação Direta:</strong> O chatbot aparece imediatamente, sem cliques necessários</div>
                            <div><strong>📱 Responsivo:</strong> Se adapta automaticamente ao tamanho do container</div>
                            <div><strong>🎨 Estilização:</strong> Mantém todas as cores, estilos e configurações definidas</div>
                            <div><strong>🔒 Seguro:</strong> Isolado em iframe protegido</div>
                          </div>
                        </div>

                        {/* Preview da Incorporação */}
                        <div className="border rounded-lg p-4">
                          <div className="flex items-center justify-between mb-3">
                            <Label className="font-medium">Preview da Incorporação</Label>
                            <span className="text-xs text-muted-foreground">Como ficará no seu site</span>
                          </div>
                          <div className="border rounded-lg overflow-hidden" style={{ height: '300px' }}>
                            <iframe 
                              src={buildInlineUrl(previewChatbot.id, { v: Date.now(), preview: true })}
                              className="w-full h-full border-0"
                              title="Preview da Incorporação"
                              allow="microphone; camera; fullscreen; clipboard-write"
                              sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                            />
                          </div>
                        </div>

                        {/* Exemplo de uso */}
                        <div className="bg-muted/30 rounded-lg p-4">
                          <Label className="font-medium mb-2 block">Exemplo de Uso</Label>
                          <div className="bg-muted/50 rounded p-3">
                            <code className="text-xs font-mono text-muted-foreground">
{`<!-- Em qualquer página HTML -->
<div style="width: 100%; max-width: 800px; margin: 0 auto;">
  <iframe 
    src="${buildPublicInlineUrl(previewChatbot.id)}" 
    frameborder="0" 
    style="width: 100%; height: 600px; border: none; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
  </iframe>
</div>`}
                            </code>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center p-8 bg-muted/50 rounded-lg">
                        <div className="w-16 h-16 mx-auto mb-4 bg-muted rounded-full flex items-center justify-center">
                          🔗
                        </div>
                        <p className="text-sm font-medium mb-1">Incorporação Indisponível</p>
                        <p className="text-xs text-muted-foreground">
                          Salve o chatbot primeiro para gerar o código de incorporação
                        </p>
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>

              <div className="flex gap-2 pt-4 border-t flex-shrink-0 mt-4">
                {/* Input oculto para importação de CSV */}
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleImportCSV}
                  className="hidden"
                />
                
                {/* Botões de Importar/Exportar */}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => csvInputRef.current?.click()}
                    className="gap-2"
                    title="Importar dados de arquivo CSV"
                  >
                    <FileUp className="w-4 h-4" />
                    Importar CSV
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportCSV}
                    className="gap-2"
                    title="Exportar dados atuais para CSV"
                  >
                    <Download className="w-4 h-4" />
                    Exportar CSV
                  </Button>
                </div>

                {/* Botões principais */}
                <div className="flex gap-2 flex-1 justify-end">
                  <Button 
                    type="submit" 
                    disabled={loading || !formData.nome.trim() || !formData.system_prompt.trim()}
                    className="min-w-[180px]"
                  >
                    {loading ? (
                      <>
                        <span className="animate-spin mr-2">⏳</span>
                        Salvando...
                      </>
                    ) : (
                      <>
                        {chatbot ? '💾 Salvar Alterações' : '✨ Criar Chatbot'}
                      </>
                    )}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={handleClose}
                    className="min-w-[100px]"
                  >
                    {chatbot ? 'Fechar' : 'Cancelar'}
                  </Button>
                </div>
              </div>
            </form>
          </div>

          {/* Preview ao vivo - ABSOLUTAMENTE FIXO - nunca afetado por scroll do formulário */}
          <div className="w-1/2 bg-muted/30 rounded-lg p-4 flex flex-col overflow-hidden" style={{ height: '100%' }}>
            <div className="flex flex-col h-full overflow-hidden">
              <div className="flex items-center justify-between flex-shrink-0 mb-4">
                <div>
                  <h4 className="text-lg font-semibold">Preview Ao Vivo</h4>
                  <p className="text-xs text-muted-foreground">Widget funcional em tempo real</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={() => {
                      if (previewChatbot?.id && previewChatbot.id !== 'preview') {
                        window.open(buildPublicTestUrl(previewChatbot.id), '_blank');
                      } else {
                        toast({
                          title: "Aviso",
                          description: "Salve o chatbot primeiro para testar o iframe",
                          variant: "default",
                        });
                      }
                    }}
                    size="sm"
                    variant="outline"
                    className="gap-2"
                    disabled={!previewChatbot?.id || previewChatbot.id === 'preview'}
                  >
                    <Eye className="w-3 h-3" />
                    Testar Iframe
                  </Button>
                  <Button
                    type="button"
                    onClick={handleCopyIframe}
                    size="sm"
                    variant="outline"
                    className="gap-2"
                    disabled={!previewChatbot?.id || previewChatbot.id === 'preview'}
                  >
                    {iframeCopied ? (
                      <>
                        <Check className="w-3 h-3 text-green-600" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copiar Iframe
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      const elem = document.querySelector('.iframe-container');
                      if (elem) {
                        if (document.fullscreenElement) {
                          document.exitFullscreen();
                        } else {
                          elem.requestFullscreen();
                        }
                      }
                    }}
                    size="sm"
                    variant="ghost"
                    title="Tela cheia"
                  >
                    <Eye className="w-3 h-3" />
                  </Button>
                </div>
              </div>
              
              {/* Abas Widget/Iframe - altura fixa para nunca quebrar */}
              <Tabs defaultValue="widget" className="flex-1 flex flex-col overflow-hidden" style={{ minHeight: 0 }}>
                <TabsList className="grid w-full grid-cols-1 flex-shrink-0 mb-2">
                  <TabsTrigger value="widget">Widget</TabsTrigger>
                  <TabsTrigger value="iframe" className="hidden">Iframe</TabsTrigger>
                </TabsList>
                
                <TabsContent value="widget" className="flex-1 m-0 overflow-hidden" style={{ minHeight: 0 }}>
                  <div className="iframe-container relative h-full bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-slate-800 dark:to-slate-900 rounded-lg overflow-hidden" style={{ minHeight: '400px' }}>
                    <ChatbotIframeWidget
                      key={`widget-${widgetKey}`}
                      chatbot={previewChatbot}
                      styleConfig={formData.style_config}
                      isExpanded={widgetExpanded}
                      onToggleExpanded={() => setWidgetExpanded(!widgetExpanded)}
                      onSendMessage={async (message, mode) => {
                        console.log('Message from widget:', message, 'Mode:', mode);
                        try {
                          const { supabase } = await import('@/integrations/supabase/client');
                          const response = await supabase.functions.invoke('chat-claude', {
                            body: {
                              chatbotId: previewChatbot.id,
                              message: message,
                              mode: mode,
                              temperature: previewChatbot.temperatura,
                              systemPrompt: previewChatbot.system_prompt,
                              urlBase: previewChatbot.url_base,
                              userId: 'preview-user'
                            }
                          });
                          
                          if (response.error) {
                            throw new Error(response.error.message);
                          }
                          
                          return response.data?.response || 'Desculpe, não consegui processar sua mensagem.';
                        } catch (error) {
                          console.error('Error in preview chat:', error);
                          return 'Erro ao enviar mensagem. Verifique se a chave da Claude está configurada.';
                        }
                      }}
                    />
                  </div>
                </TabsContent>
                
                <TabsContent value="iframe" className="flex-1 m-0 min-h-0 overflow-hidden">
                  <div className="iframe-container relative h-full bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-slate-800 dark:to-slate-900 rounded-lg overflow-hidden" style={{ minHeight: '400px' }}>
                    {previewChatbot && previewChatbot.id !== 'preview' ? (
                      <iframe 
                        key={`${iframeKey}-${previewChatbot.id}`}
                        src={buildEmbedUrl(previewChatbot.id, { v: Date.now() })}
                        className="w-full h-full border-0 rounded-lg"
                        title="Preview do Chatbot - Iframe"
                        allow="microphone; camera; fullscreen; clipboard-write"
                        sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                        style={{ 
                          minHeight: '600px', 
                          maxHeight: '100%'
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center relative">
                        <ChatbotIframeWidget
                          key={`iframe-widget-${widgetKey}`}
                          chatbot={previewChatbot}
                          styleConfig={formData.style_config}
                          isExpanded={iframeWidgetExpanded}
                          onToggleExpanded={() => setIframeWidgetExpanded(!iframeWidgetExpanded)}
                          onSendMessage={async (message, mode) => {
                            console.log('Message from iframe widget:', message, 'Mode:', mode);
                            try {
                              const { supabase } = await import('@/integrations/supabase/client');
                              const response = await supabase.functions.invoke('chat-claude', {
                                body: {
                                  chatbotId: previewChatbot.id,
                                  message: message,
                                  mode: mode,
                                  temperature: previewChatbot.temperatura,
                                  systemPrompt: previewChatbot.system_prompt,
                                  urlBase: previewChatbot.url_base,
                                  userId: 'preview-user'
                                }
                              });
                              
                              if (response.error) {
                                throw new Error(response.error.message);
                              }
                              
                              return response.data?.response || 'Desculpe, não consegui processar sua mensagem.';
                            } catch (error) {
                              console.error('Error in preview chat:', error);
                              return 'Erro ao enviar mensagem. Verifique se a chave da Claude está configurada.';
                            }
                          }}
                        />
                        {previewChatbot?.id === 'preview' && (
                          <div className="absolute top-4 left-4 bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-200 px-3 py-1 rounded-lg text-xs font-medium">
                            Preview Mode - Salve para funcionalidade completa
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  
                  {/* Seção de Código do Iframe */}
                  <div className="mt-4 p-4 bg-muted/30 rounded-lg border">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-medium">Código do Iframe</h4>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          onClick={() => {
                            if (previewChatbot?.id && previewChatbot.id !== 'preview') {
                              window.open(buildPublicTestUrl(previewChatbot.id), '_blank');
                            } else {
                              toast({
                                title: "Aviso", 
                                description: "Salve o chatbot primeiro para testar o iframe",
                                variant: "default",
                              });
                            }
                          }}
                          size="sm"
                          variant="outline"
                          className="gap-2"
                        >
                          <Eye className="w-3 h-3" />
                          Testar
                        </Button>
                        <Button
                          type="button"
                          onClick={handleCopyIframe}
                          size="sm"
                          variant="outline"
                          className="gap-2"
                        >
                          {iframeCopied ? (
                            <>
                              <Check className="w-3 h-3 text-green-600" />
                              Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copiar
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                    <div className="relative">
                      <pre className="text-xs bg-background p-3 rounded overflow-x-auto text-muted-foreground border">
{`<iframe 
  src="${previewChatbot?.id && previewChatbot.id !== 'preview' ? buildPublicEmbedUrl(previewChatbot.id) : `${getPublicEmbedOrigin()}/embed/CHATBOT_ID`}" 
  width="100%" 
  height="100%" 
  frameborder="0"
  allowtransparency="true"
  style="border: none; position: fixed; bottom: 0; right: 0; width: 100vw; height: 100vh; z-index: 9999; pointer-events: none; background: transparent;">
</iframe>`}
                      </pre>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Este código funciona em qualquer site. O chatbot abrirá automaticamente com os controles Minimizar/Estender funcionais.
                    </p>
                  </div>
                </TabsContent>
              </Tabs>
              
              <div className="text-xs text-muted-foreground bg-muted/50 p-3 rounded space-y-1">
                <div><strong>🌐 Origem pública:</strong> {getPublicEmbedOrigin()}</div>
                <div><strong>📍 Estado:</strong> {formData.style_config.position} • {formData.iframe_config.extendEnabled ? 'Estender habilitado' : 'Apenas widget'}</div>
                <div><strong>🎨 Ícone:</strong> {formData.style_config.backgroundTransparent ? 'Sem fundo' : 'Com fundo'} • {formData.style_config.iconStyle}</div>
                {previewChatbot?.id !== 'preview' && (
                  <div><strong>🆔 ID:</strong> <code className="bg-background px-1 rounded text-xs">{previewChatbot?.id}</code></div>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
