
import { useState, useEffect, useRef } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, HelpCircle, Home, Send, Maximize2, Minimize2, X, Sparkles, ChevronLeft, Info, ArrowLeft, RotateCcw } from 'lucide-react';
import { linkifyText } from "@/lib/utils";
import { resolveAppAssetUrl } from "@/utils/urls";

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
  borderRadius?: number;
  colors: {
    header: string;
    messageBackground: string;
    text: string;
  };
}

interface ChatbotIframeWidgetProps {
  chatbot: {
    id: string;
    nome: string;
    icone_url?: string;
    modos: {
      inicio: boolean;
      conversa: boolean;
      ajuda: boolean;
    };
    modo_conteudos?: {
      inicio: string;
      ajuda: string;
      conversa: string;
    };
    system_prompt: string;
    temperatura: number;
    iframe_config: {
      allowedModes: string[];
      defaultMode: string;
      extendEnabled: boolean;
      autoGreeting?: boolean;
      greetingType?: 'inline' | 'balloon' | 'highlight';
      customGreetingText?: string;
      showGreetingAvatar?: boolean;
      showSuggestions?: boolean;
    };
    bloqueado?: boolean;
    saldo_bbs?: number;
    about_config?: {
      description: string;
      subtitle: string;
      specialties: string[];
      functionalities: string[];
    };
    custom_suggestions?: string[];
  };
  styleConfig: StyleConfig;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onSendMessage?: (message: string, mode: string) => Promise<string>;
  onNewConversation?: () => void;
}

interface ExtendedState {
  isFullScreen: boolean;
  originalDimensions?: {
    width: string;
    height: string;
    right?: string;
    left?: string;
    bottom: string;
  };
}

interface Message {
  content: string;
  isBot: boolean;
  timestamp: Date;
  status?: 'sending' | 'sent' | 'delivered';
}

// Extract clean description from system_prompt
const extractChatbotDescription = (systemPrompt: string, chatbotName: string): string => {
  if (!systemPrompt) return `Assistente virtual ${chatbotName} pronto para ajudá-lo.`;
  
  // Remove XML tags and technical content
  let cleanText = systemPrompt
    .replace(/<[^>]+>/g, ' ') // Remove XML tags
    .replace(/\{\{[^}]+\}\}/g, '') // Remove template variables
    .replace(/new Date\(\)[^}]+/g, '') // Remove JS code
    .replace(/Data e Hora Actuais:[^<]*/gi, '') // Remove date/time context
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();

  // Try to extract the role/purpose
  const rolePatterns = [
    /(?:papel|role|função|propósito)[:\s]*([^.]+\.)/i,
    /(?:nome|name)[:\s]*\w+[.\s]*(?:papel|role)?[:\s]*([^.]+\.)/i,
    /(?:sou|eu sou|atuo como)[:\s]*([^.]+\.)/i,
    /(?:assistente|concierge|especialista)[^.]*\.([^.]+\.)/i,
  ];

  for (const pattern of rolePatterns) {
    const match = cleanText.match(pattern);
    if (match && match[1]) {
      return match[1].trim().slice(0, 150);
    }
  }

  // Extract first meaningful sentence if no pattern matched
  const sentences = cleanText.split(/[.!?]+/).filter(s => s.trim().length > 10);
  if (sentences.length > 0) {
    const meaningfulSentence = sentences.find(s => 
      !s.toLowerCase().includes('context') && 
      !s.toLowerCase().includes('variable') &&
      s.trim().length > 20
    );
    if (meaningfulSentence) {
      return meaningfulSentence.trim().slice(0, 150) + '.';
    }
  }

  return `Assistente virtual ${chatbotName} pronto para ajudá-lo.`;
};

// Extract capabilities from system_prompt
const extractCapabilities = (systemPrompt: string): string[] => {
  if (!systemPrompt) return [];
  
  const prompt = systemPrompt.toLowerCase();
  const capabilities: string[] = [];
  
  if (prompt.includes('venda') || prompt.includes('lead') || prompt.includes('captação')) {
    capabilities.push('💼 Vendas e Leads');
  }
  if (prompt.includes('suporte') || prompt.includes('ajuda') || prompt.includes('problema')) {
    capabilities.push('🛠️ Suporte Técnico');
  }
  if (prompt.includes('agenda') || prompt.includes('reserva') || prompt.includes('consulta')) {
    capabilities.push('📅 Agendamentos');
  }
  if (prompt.includes('pedido') || prompt.includes('produto') || prompt.includes('compra')) {
    capabilities.push('🛒 Pedidos e Compras');
  }
  if (prompt.includes('informação') || prompt.includes('perguntas') || prompt.includes('faq')) {
    capabilities.push('ℹ️ Informações');
  }
  if (prompt.includes('atendimento') || prompt.includes('cliente') || prompt.includes('usuário')) {
    capabilities.push('👤 Atendimento ao Cliente');
  }
  if (prompt.includes('concierge') || prompt.includes('hotel') || prompt.includes('hospedagem')) {
    capabilities.push('🏨 Serviços de Concierge');
  }
  if (prompt.includes('digital') || prompt.includes('online') || prompt.includes('virtual')) {
    capabilities.push('🌐 Assistência Digital');
  }
  
  return capabilities.slice(0, 4); // Max 4 capabilities
};

// Smart suggestions based on chatbot's custom_suggestions or system_prompt
const getSmartSuggestions = (chatbot: ChatbotIframeWidgetProps['chatbot'], mode: string): string[] => {
  // PRIORIDADE 1: Usar custom_suggestions se existirem e não estiverem vazias
  if (chatbot.custom_suggestions && chatbot.custom_suggestions.length > 0) {
    return chatbot.custom_suggestions.slice(0, 5); // Max 5 custom suggestions
  }
  
  // PRIORIDADE 2: Gerar automaticamente do system_prompt
  const systemPrompt = chatbot.system_prompt?.toLowerCase() || '';
  const suggestions: string[] = [];
  
  // Lead capture / Sales
  if (systemPrompt.includes('lead') || systemPrompt.includes('venda') || systemPrompt.includes('captação') || systemPrompt.includes('cliente')) {
    suggestions.push('Quero conhecer os serviços', 'Solicitar orçamento', 'Falar com consultor');
  }
  // Support / Help
  else if (systemPrompt.includes('suporte') || systemPrompt.includes('ajuda') || systemPrompt.includes('atendimento')) {
    suggestions.push('Preciso de suporte', 'Tenho um problema', 'Verificar status');
  }
  // Scheduling / Appointments
  else if (systemPrompt.includes('agenda') || systemPrompt.includes('consulta') || systemPrompt.includes('reserva') || systemPrompt.includes('marcação')) {
    suggestions.push('Agendar consulta', 'Ver horários disponíveis', 'Remarcar compromisso');
  }
  // E-commerce / Orders
  else if (systemPrompt.includes('pedido') || systemPrompt.includes('compra') || systemPrompt.includes('produto') || systemPrompt.includes('loja')) {
    suggestions.push('Ver meus pedidos', 'Rastrear entrega', 'Fazer novo pedido');
  }
  // Information / FAQ
  else if (systemPrompt.includes('informação') || systemPrompt.includes('perguntas') || systemPrompt.includes('faq')) {
    suggestions.push('Perguntas frequentes', 'Saiba mais sobre nós', 'Contato direto');
  }
  // General assistant
  else {
    switch (mode) {
      case 'inicio':
        suggestions.push(`O que ${chatbot.nome} pode fazer?`, 'Como funciona?', 'Começar agora');
        break;
      case 'ajuda':
        suggestions.push('Dúvidas frequentes', 'Preciso de ajuda', 'Falar com humano');
        break;
      default:
        suggestions.push('Olá, preciso de ajuda', 'Quais são os serviços?', 'Falar com atendente');
    }
  }
  
  return suggestions.slice(0, 3); // Max 3 suggestions
};

export default function ChatbotIframeWidget({
  chatbot,
  styleConfig,
  isExpanded,
  onToggleExpanded,
  onSendMessage,
  onNewConversation
}: ChatbotIframeWidgetProps) {
  
  const [activeMode, setActiveMode] = useState(chatbot.iframe_config.defaultMode);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [extendedState, setExtendedState] = useState<ExtendedState>({ isFullScreen: false });
  const [showGreetingPopup, setShowGreetingPopup] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(true);
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const [isExpandTransitioning, setIsExpandTransitioning] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const initKeyRef = useRef<string>('');
  const chatbotIconUrl = resolveAppAssetUrl(chatbot.icone_url);

  // Send resize message to parent iframe
  const sendResizeMessage = (expanded: boolean) => {
    const iconSize = styleConfig.iconSize || 60;
    const offsetX = styleConfig.offset?.x || 20;
    const offsetY = styleConfig.offset?.y || 20;
    const minimizedW = iconSize + offsetX + 300; // extra for greeting popup horizontal
    // If greeting popup is showing, need much more vertical space for the balloon above the icon
    const greetingExtraH = showGreetingPopup ? 200 : 0;
    const minimizedH = iconSize + offsetY + 20 + greetingExtraH;
    
    try {
      if (window.parent !== window) {
        window.parent.postMessage({
          type: 'botleva-chatbot-resize',
          isExpanded: expanded,
          chatbotId: chatbot.id,
          width: expanded ? 500 : minimizedW,
          height: expanded ? 650 : minimizedH
        }, '*');

        // Also try same-origin direct resize
        try {
          const iframes = window.parent.document.querySelectorAll('iframe');
          iframes.forEach((iframe: HTMLIFrameElement) => {
            try {
              if (iframe.contentWindow === window) {
                if (expanded) {
                  iframe.style.width = '500px';
                  iframe.style.height = '650px';
                } else {
                  iframe.style.width = `${minimizedW}px`;
                  iframe.style.height = `${minimizedH}px`;
                }
              }
            } catch (e) { /* cross-origin */ }
          });
        } catch (e) { /* cross-origin */ }
      }
    } catch (e) { /* not in iframe */ }
  };

  // Handle opening the chatbot - resize iframe FIRST, then expand
  const handleOpen = () => {
    setIsExpandTransitioning(true);
    sendResizeMessage(true);
    // Give iframe time to resize before rendering expanded content
    setTimeout(() => {
      onToggleExpanded();
      setIsExpandTransitioning(false);
    }, 150);
  };

  // Handle closing - collapse immediately, then resize
  const handleClose = () => {
    onToggleExpanded();
    sendResizeMessage(false);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent]);

  // Keep parent iframe in sync when isExpanded changes externally
  useEffect(() => {
    sendResizeMessage(isExpanded);
  }, [isExpanded]);

  useEffect(() => {
    const key = `${chatbot.id}:${activeMode}`;
    // IMPORTANT: não reinicializar o chat quando o chatbot atualizar (ex.: consumo de BBs)
    // pois isso apaga as mensagens do usuário em embeds/iframes.
    if (initKeyRef.current !== key) {
      initializeChat();
      initKeyRef.current = key;
    }
  }, [activeMode, chatbot.id]);

  useEffect(() => {
    if (chatbot.iframe_config.autoGreeting && !isExpanded) {
      const timer = setTimeout(() => {
        setShowGreetingPopup(true);
        // Resize iframe to accommodate greeting popup
        sendResizeMessage(false);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      setShowGreetingPopup(false);
    }
  }, [chatbot.iframe_config.autoGreeting, isExpanded]);

  // Focus textarea when expanded
  useEffect(() => {
    if (isExpanded && textareaRef.current) {
      setTimeout(() => textareaRef.current?.focus(), 300);
    }
  }, [isExpanded]);

  // Auto-resize textarea
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
  };

  // Handle keyboard - Enter creates paragraph, Ctrl+Enter or button sends
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSendMessage();
    }
    // Plain Enter just creates new line (default behavior)
  };

  const initializeChat = () => {
    let initialMessage = '';
    
    switch (activeMode) {
      case 'inicio':
        initialMessage = chatbot.modo_conteudos?.inicio || `Bem-vindo ao ${chatbot.nome}! Como posso ajudá-lo hoje?`;
        break;
      case 'ajuda':
        initialMessage = chatbot.modo_conteudos?.ajuda || 'Central de Ajuda. Como posso ajudá-lo?';
        break;
      case 'conversa':
      default:
        initialMessage = chatbot.modo_conteudos?.conversa || 'Olá! Estou aqui para ajudar. Como posso te apoiar hoje?';
    }

    setMessages([{ 
      content: initialMessage, 
      isBot: true, 
      timestamp: new Date(),
      status: 'delivered'
    }]);
    setShowQuickReplies(true);
  };

  // Handle starting a new conversation (reset session and UI)
  const handleNewConversation = () => {
    // Reset UI state
    setMessages([]);
    setInput('');
    setStreamingContent('');
    setIsTyping(false);
    setIsStreaming(false);
    setShowQuickReplies(true);
    setShowInfoPanel(false);
    initKeyRef.current = ''; // Force re-initialization
    
    // Call parent to reset session ID
    if (onNewConversation) {
      onNewConversation();
    }
    
    // Re-initialize with fresh message
    setTimeout(() => {
      initializeChat();
    }, 100);
  };

  const handleSendMessage = async (messageText?: string) => {
    const textToSend = messageText || input.trim();
    if (!textToSend) return;

    setShowQuickReplies(false);

    const userMessage: Message = { 
      content: textToSend, 
      isBot: false, 
      timestamp: new Date(),
      status: 'sending'
    };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    // Update to sent status
    setTimeout(() => {
      setMessages(prev => prev.map((msg, idx) => 
        idx === prev.length - 1 && !msg.isBot ? { ...msg, status: 'sent' } : msg
      ));
    }, 300);

    if (onSendMessage) {
      try {
        const response = await onSendMessage(textToSend, activeMode);
        setIsTyping(false);
        
        // Start streaming animation
        setIsStreaming(true);
        setStreamingContent('');
        
        // Animate typing character by character
        const chars = response.split('');
        let currentContent = '';
        
        for (let i = 0; i < chars.length; i++) {
          currentContent += chars[i];
          setStreamingContent(currentContent);
          
          const char = chars[i];
          const delay = char === ' ' ? 8 : char.match(/[.!?;:]/) ? 120 : char.match(/[,]/) ? 40 : 10;
          await new Promise(resolve => setTimeout(resolve, delay));
        }
        
        // Complete streaming
        setIsStreaming(false);
        setStreamingContent('');
        
        const botResponse: Message = { 
          content: response || 'Desculpe, não consegui processar sua mensagem.',
          isBot: true,
          timestamp: new Date(),
          status: 'delivered'
        };
        setMessages(prev => [...prev, botResponse]);
        
        // Show quick replies after response
        setTimeout(() => setShowQuickReplies(true), 500);
        
      } catch (error) {
        console.error('Error sending message:', error);
        setIsTyping(false);
        setIsStreaming(false);
        const errorResponse: Message = { 
          content: 'Desculpe, ocorreu um erro ao enviar sua mensagem. Tente novamente.',
          isBot: true,
          timestamp: new Date(),
          status: 'delivered'
        };
        setMessages(prev => [...prev, errorResponse]);
      }
    } else {
      setIsTyping(false);
      const errorResponse: Message = { 
        content: 'Erro de configuração: função de envio não encontrada.',
        isBot: true,
        timestamp: new Date(),
        status: 'delivered'
      };
      setMessages(prev => [...prev, errorResponse]);
    }
  };

  const handleQuickReply = (reply: string) => {
    setShowQuickReplies(false); // Hide immediately on click
    handleSendMessage(reply);
  };

  const getAvailableModes = () => {
    return chatbot.iframe_config.allowedModes
      .filter(mode => chatbot.modos[mode as keyof typeof chatbot.modos])
      .map(mode => {
        switch (mode) {
          case 'inicio':
            return { key: 'inicio', label: 'Início', icon: Home };
          case 'conversa':
            return { key: 'conversa', label: 'Conversa', icon: MessageCircle };
          case 'ajuda':
            return { key: 'ajuda', label: 'Ajuda', icon: HelpCircle };
          default:
            return null;
        }
      })
      .filter(Boolean) as Array<{ key: string; label: string; icon: any }>;
  };

  const getChatbotInitial = () => chatbot.nome.charAt(0).toUpperCase();

  const getIconBorderRadius = () => {
    const radius = styleConfig.borderRadius || 8;
    return styleConfig.iconStyle === 'circular' ? '50%' : `${radius}px`;
  };

  const getChatbotBorderRadius = () => `${styleConfig.borderRadius || 8}px`;

  // Helper to determine if a color is light or dark
  const isLightColor = (color: string): boolean => {
    try {
      const hex = color.replace('#', '');
      if (hex.length < 6) return true; // Default to light if invalid
      const r = parseInt(hex.substr(0, 2), 16);
      const g = parseInt(hex.substr(2, 2), 16);
      const b = parseInt(hex.substr(4, 2), 16);
      const brightness = (r * 299 + g * 587 + b * 114) / 1000;
      return brightness > 128;
    } catch {
      return true; // Default to light background assumption
    }
  };

  // CRITICAL: Always ensure text is visible - dark text on light backgrounds, light text on dark
  const getAdaptiveTextColor = (bgColor: string): string => {
    const bgIsLight = isLightColor(bgColor);
    // Force proper contrast: dark text on light bg, light text on dark bg
    return bgIsLight ? '#1a1a1a' : '#ffffff';
  };

  // Calculate adaptive text color based ONLY on message background
  const adaptiveTextColor = getAdaptiveTextColor(styleConfig.colors.messageBackground);

  const getResponsiveDimensions = () => {
    if (extendedState.isFullScreen) {
      const isMobile = window.innerWidth <= 768;
      return isMobile 
        ? { width: '95vw', height: '85vh', maxWidth: '95vw', maxHeight: '85vh' }
        : { width: '600px', height: '700px', maxWidth: '80vw', maxHeight: '80vh' };
    }
    return { width: '384px', height: '520px', maxWidth: '90vw', maxHeight: '90vh' };
  };

  const handleExtendToggle = () => {
    setExtendedState(prev => ({ ...prev, isFullScreen: !prev.isFullScreen }));
  };

  const getAnimationClass = () => {
    if (styleConfig.iconAnimation === 'none') return '';
    const speed = styleConfig.animationSpeed || 'medium';
    const baseClass = 'chatbot-icon-animated';
    const speedClass = `speed-${speed}`;
    
    const animationMap: Record<string, string> = {
      pulse: 'animate-pulse',
      bounce: 'animate-bounce',
      float: 'animate-float',
      spin: 'animate-spin',
      ping: 'animate-ping',
      wiggle: 'animate-wiggle',
      shake: 'animate-shake',
      glow: 'animate-glow'
    };
    
    return `${baseClass} ${speedClass} ${animationMap[styleConfig.iconAnimation] || ''}`;
  };

  const getOpenAnimationClass = () => {
    if (!isExpanded) return '';
    const animMap: Record<string, string> = {
      fade: 'animate-fade-in',
      slide: 'animate-slide-in-right',
      scale: 'animate-scale-in'
    };
    return animMap[styleConfig.openAnimation] || 'animate-fade-in';
  };

  const getGreetingMessage = () => {
    return chatbot.iframe_config.customGreetingText || 
           chatbot.modo_conteudos?.conversa || 
           'Olá! Estou aqui para ajudar. Como posso te apoiar hoje?';
  };

  const getGreetingPopupStyle = () => {
    const greetingType = chatbot.iframe_config.greetingType || 'balloon';
    const base = { borderRadius: '16px', boxShadow: '0 8px 32px rgba(0,0,0,0.12)', padding: '12px 16px' };
    
    if (greetingType === 'highlight') {
      return { ...base, backgroundColor: styleConfig.colors.header, border: 'none', borderRadius: '20px', boxShadow: '0 6px 24px rgba(0,0,0,0.2)', padding: '14px 18px' };
    }
    if (greetingType === 'inline') {
      return { ...base, backgroundColor: '#ffffff', border: 'none', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)' };
    }
    return { ...base, backgroundColor: '#ffffff', border: `2px solid ${styleConfig.colors.header}` };
  };

  const getGreetingTextColor = () => {
    return (chatbot.iframe_config.greetingType === 'highlight') ? '#ffffff' : styleConfig.colors.text;
  };

  const availableModes = getAvailableModes();
  const smartSuggestions = getSmartSuggestions(chatbot, activeMode);
  const showSuggestionsEnabled = chatbot.iframe_config.showSuggestions !== false;

  // Transitioning state - show nothing while iframe resizes
  if (isExpandTransitioning) {
    return null;
  }

  // Widget minimizado
  if (!isExpanded) {
    return (
      <div
        className="chatbot-widget fixed z-50"
        style={{
          [styleConfig.position === 'bottom-right' ? 'right' : 'left']: `${styleConfig.offset.x}px`,
          bottom: `${styleConfig.offset.y}px`,
        }}
      >
        <Button
          onClick={handleOpen}
          className={`${getAnimationClass()} hover:scale-110 transition-all duration-300 overflow-hidden cursor-pointer relative flex items-center justify-center`}
          style={{
            width: `${styleConfig.iconSize}px`,
            height: `${styleConfig.iconSize}px`,
            borderRadius: getIconBorderRadius(),
            borderWidth: styleConfig.backgroundTransparent ? '0px' : `${styleConfig.borderWidth || 0}px`,
            borderStyle: 'solid',
            borderColor: styleConfig.backgroundTransparent ? 'transparent' : styleConfig.colors.header,
            background: styleConfig.backgroundTransparent ? 'transparent' : styleConfig.colors.header,
            boxShadow: styleConfig.removeShadow ? 'none' : '0 4px 20px rgba(0,0,0,0.2)',
            pointerEvents: 'auto',
            padding: styleConfig.backgroundTransparent ? '0px' : '8px',
          }}
        >
          {chatbotIconUrl ? (
            <img 
              src={chatbotIconUrl} 
              alt={`Abrir ${chatbot.nome}`}
              className="pointer-events-none"
              style={{
                width: styleConfig.backgroundTransparent ? `${styleConfig.iconSize}px` : '100%',
                height: styleConfig.backgroundTransparent ? `${styleConfig.iconSize}px` : '100%',
                objectFit: 'cover',
                objectPosition: 'center',
                borderRadius: styleConfig.backgroundTransparent ? getIconBorderRadius() : 'inherit'
              }}
              draggable={false}
            />
          ) : (
            <MessageCircle 
              className="pointer-events-none"
              style={{ 
                color: styleConfig.backgroundTransparent ? styleConfig.colors.header : 'white',
                width: `${styleConfig.iconSize * 0.5}px`,
                height: `${styleConfig.iconSize * 0.5}px`
              }}
            />
          )}
        </Button>

        {/* Premium Greeting Popup */}
        {showGreetingPopup && chatbot.iframe_config.autoGreeting && (
          <div
            className="absolute animate-fade-in pointer-events-auto"
            style={{
            [styleConfig.position === 'bottom-right' ? 'right' : 'left']: `${styleConfig.iconSize + 12}px`,
              bottom: '0px',
              minWidth: '200px',
              maxWidth: '280px',
              width: 'auto',
              zIndex: 40,
              overflow: 'visible',
            }}
          >
            <div
              className="relative premium-chat-entrance"
              style={getGreetingPopupStyle()}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowGreetingPopup(false);
                  setTimeout(() => sendResizeMessage(false), 50);
                }}
                className="absolute -top-2 -right-2 w-6 h-6 flex items-center justify-center rounded-full bg-gray-800 hover:bg-gray-900 transition-all shadow-lg hover:scale-110"
                style={{ color: '#ffffff' }}
              >
                <X className="w-3 h-3" />
              </button>

              <div className="flex gap-3 items-start">
                {chatbot.iframe_config.showGreetingAvatar !== false && (
                  <div className="premium-avatar flex-shrink-0">
                    <Avatar className="w-10 h-10">
                      <AvatarImage src={chatbotIconUrl} alt={chatbot.nome} />
                      <AvatarFallback style={{ backgroundColor: styleConfig.colors.header, color: '#ffffff' }}>
                        {getChatbotInitial()}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                )}
                <div className="flex-1">
                  <p 
                    className="font-medium text-sm leading-relaxed" 
                    style={{ 
                      color: getGreetingTextColor(),
                      wordBreak: 'normal',
                      overflowWrap: 'break-word',
                      whiteSpace: 'normal'
                    }}
                  >
                    {getGreetingMessage()}
                  </p>
                </div>
              </div>

              {chatbot.iframe_config.greetingType !== 'inline' && (
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rotate-45"
                  style={{
                    [styleConfig.position === 'bottom-right' ? 'right' : 'left']: '-7px',
                    ...(chatbot.iframe_config.greetingType === 'highlight' 
                      ? { backgroundColor: styleConfig.colors.header }
                      : { backgroundColor: '#ffffff', border: `2px solid ${styleConfig.colors.header}`, borderLeft: 'none', borderBottom: 'none' }
                    )
                  }}
                />
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Widget expandido - Premium Design Inspirado
    return (
      <>
        <style>{`
          .bot-message-content, .bot-message-content * { color: ${adaptiveTextColor} !important; }
          .bot-message-content a { text-decoration: underline !important; color: ${adaptiveTextColor} !important; }
          .chat-label-adaptive { color: ${adaptiveTextColor} !important; }
          .premium-scrollbar::-webkit-scrollbar { width: 4px; }
          .premium-scrollbar::-webkit-scrollbar-track { background: transparent; }
          .premium-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 2px; }
          .premium-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.25); }
          @keyframes fadeSlideIn {
            from { opacity: 0; transform: translateY(8px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .premium-fade-in { animation: fadeSlideIn 0.3s ease-out forwards; }
        `}</style>
      <div
        className={`chatbot-widget chatbot-widget-expanded fixed z-50 ${getOpenAnimationClass()}`}
        style={{
          [styleConfig.position === 'bottom-right' ? 'right' : 'left']: `${styleConfig.offset.x}px`,
          bottom: `${styleConfig.offset.y}px`,
          ...getResponsiveDimensions()
        }}
      >
        {/* Container Principal com Gradiente */}
        <div 
          className="w-full h-full flex flex-col overflow-hidden relative"
          style={{ 
            background: `linear-gradient(180deg, ${styleConfig.colors.header} 0%, ${styleConfig.colors.header}dd 100%)`,
            borderRadius: '24px',
            boxShadow: styleConfig.removeShadow ? 'none' : '0 25px 50px -12px rgba(0,0,0,0.25)',
          }}
        >
          {/* Header Premium - Minimalista */}
          <div className="flex items-center justify-between px-5 py-4 flex-shrink-0">
            <button 
              onClick={handleClose}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            
            {/* Nome do Chatbot no Centro */}
            <div className="flex-1 flex justify-center">
              <span className="text-white font-semibold text-sm">{chatbot.nome}</span>
            </div>
            
            <div className="flex items-center gap-2">
              {chatbot.iframe_config.extendEnabled && (
                <button 
                  onClick={handleExtendToggle}
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 transition-all"
                >
                  {extendedState.isFullScreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>
              )}
              <button 
                onClick={() => setShowInfoPanel(true)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 transition-all"
              >
                <Info className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Painel de Informações do Chatbot */}
          {showInfoPanel && (
            <div 
              className="absolute inset-0 z-20 flex flex-col rounded-3xl overflow-hidden animate-fade-in"
              style={{ 
                background: `linear-gradient(180deg, ${styleConfig.colors.header} 0%, ${styleConfig.colors.header}ee 100%)`,
              }}
            >
              {/* Header do Painel */}
              <div className="flex items-center justify-between px-5 py-4 flex-shrink-0">
                <button 
                  onClick={() => setShowInfoPanel(false)}
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 transition-all"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <span className="text-white font-semibold text-sm">Sobre {chatbot.nome}</span>
                <div className="w-10" />
              </div>
              
              {/* Conteúdo do Painel */}
              <div 
                className="flex-1 mx-3 mb-3 rounded-3xl overflow-hidden flex flex-col"
                style={{ backgroundColor: styleConfig.colors.messageBackground }}
              >
                {/* Avatar e Nome - Fixo no Topo */}
                <div 
                  className="flex-shrink-0 p-6 pb-4 text-center border-b"
                  style={{ borderColor: styleConfig.colors.header + '20' }}
                >
                  {chatbotIconUrl ? (
                    <img 
                      src={chatbotIconUrl} 
                      alt={chatbot.nome}
                      className="w-20 h-20 rounded-2xl object-cover shadow-lg mx-auto mb-3"
                    />
                  ) : (
                    <div 
                      className="w-20 h-20 rounded-2xl flex items-center justify-center shadow-lg mx-auto mb-3"
                      style={{ backgroundColor: styleConfig.colors.header }}
                    >
                      <MessageCircle className="w-10 h-10 text-white" />
                    </div>
                  )}
                  <h2 
                    className="text-lg font-bold"
                    style={{ color: adaptiveTextColor }}
                  >
                    {chatbot.nome}
                  </h2>
                  <Badge 
                    className="mt-2"
                    style={{ 
                      backgroundColor: styleConfig.colors.header + '20',
                      color: styleConfig.colors.header 
                    }}
                  >
                    {chatbot.about_config?.subtitle || 'Assistente Virtual'}
                  </Badge>
                </div>

                {/* Conteúdo Scrollável */}
                <ScrollArea className="flex-1">
                  <div className="p-5 space-y-5">
                    {/* Descrição - Usa about_config ou fallback para system_prompt */}
                    <div className="space-y-2">
                      <h3 
                        className="text-sm font-semibold"
                        style={{ color: adaptiveTextColor }}
                      >
                        O que posso fazer:
                      </h3>
                      <p 
                        className="text-sm leading-relaxed opacity-90"
                        style={{ color: adaptiveTextColor }}
                      >
                        {chatbot.about_config?.description || extractChatbotDescription(chatbot.system_prompt, chatbot.nome)}
                      </p>
                    </div>
                    
                    {/* Especialidades - Usa about_config ou fallback para extração automática */}
                    {((chatbot.about_config?.specialties && chatbot.about_config.specialties.length > 0) || extractCapabilities(chatbot.system_prompt).length > 0) && (
                      <div className="space-y-2">
                        <h3 
                          className="text-sm font-semibold"
                          style={{ color: adaptiveTextColor }}
                        >
                          Especialidades:
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {(chatbot.about_config?.specialties && chatbot.about_config.specialties.length > 0 
                            ? chatbot.about_config.specialties 
                            : extractCapabilities(chatbot.system_prompt)
                          ).map((specialty, i) => (
                            <Badge 
                              key={i}
                              variant="outline" 
                              style={{ borderColor: styleConfig.colors.header, color: adaptiveTextColor }}
                            >
                              {specialty}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Funcionalidades - Usa about_config ou fallback para modos */}
                    <div className="space-y-2">
                      <h3 
                        className="text-sm font-semibold"
                        style={{ color: adaptiveTextColor }}
                      >
                        Funcionalidades:
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {chatbot.about_config?.functionalities && chatbot.about_config.functionalities.length > 0 ? (
                          chatbot.about_config.functionalities.map((func, i) => (
                            <Badge key={i} variant="outline" style={{ borderColor: styleConfig.colors.header, color: adaptiveTextColor }}>
                              {func}
                            </Badge>
                          ))
                        ) : (
                          <>
                            {chatbot.modos.conversa && (
                              <Badge variant="outline" style={{ borderColor: styleConfig.colors.header, color: adaptiveTextColor }}>
                                💬 Conversa
                              </Badge>
                            )}
                            {chatbot.modos.ajuda && (
                              <Badge variant="outline" style={{ borderColor: styleConfig.colors.header, color: adaptiveTextColor }}>
                                ❓ Ajuda
                              </Badge>
                            )}
                            {chatbot.modos.inicio && (
                              <Badge variant="outline" style={{ borderColor: styleConfig.colors.header, color: adaptiveTextColor }}>
                                🏠 Início
                              </Badge>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    
                    {/* Botão Nova Conversa */}
                    <button
                      onClick={handleNewConversation}
                      className="w-full py-3 rounded-xl font-semibold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 mb-3"
                      style={{ 
                        backgroundColor: 'transparent',
                        border: `2px solid ${styleConfig.colors.header}`,
                        color: styleConfig.colors.header
                      }}
                    >
                      <RotateCcw className="w-4 h-4" />
                      Iniciar nova conversa
                    </button>
                    
                    {/* Botão Voltar */}
                    <button
                      onClick={() => setShowInfoPanel(false)}
                      className="w-full py-3 rounded-xl font-semibold text-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                      style={{ 
                        backgroundColor: styleConfig.colors.header,
                        color: '#ffffff'
                      }}
                    >
                      Voltar à Conversa
                    </button>
                  </div>
                </ScrollArea>
              </div>
            </div>
          )}

          {/* Área de Mensagens - Design Premium */}
          <div 
            className="flex-1 flex flex-col mx-3 mb-3 rounded-3xl overflow-hidden"
            style={{ 
              backgroundColor: styleConfig.colors.messageBackground,
            }}
          >
            {/* Avatar Fixo no Topo */}
            {chatbotIconUrl && (
              <div 
                className="flex justify-center py-4 flex-shrink-0 sticky top-0 z-10"
                style={{ backgroundColor: styleConfig.colors.messageBackground }}
              >
                <img 
                  src={chatbotIconUrl} 
                  alt={chatbot.nome}
                  className="w-16 h-16 rounded-2xl object-cover shadow-lg"
                />
              </div>
            )}
            
            <ScrollArea className="flex-1 overflow-y-auto premium-scrollbar">
              <div className="p-5 space-y-4">
                {messages.map((message, index) => (
                  <div
                    key={index}
                    className={`premium-fade-in ${message.isBot ? '' : 'flex flex-col items-end'}`}
                    style={{ animationDelay: `${index * 80}ms` }}
                  >
                    {/* Label Assistente/Você */}
                    <span 
                      className="text-xs font-semibold mb-2 block"
                      style={{ color: message.isBot ? adaptiveTextColor : styleConfig.colors.header }}
                    >
                      {message.isBot ? 'Assistente' : 'Você'}
                    </span>
                    
                    {/* Mensagem com Balão */}
                    <div
                      className={`text-sm leading-relaxed prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0 bot-message-content ${message.status === 'sending' ? 'opacity-70' : ''}`}
                      style={!message.isBot ? { 
                        backgroundColor: styleConfig.colors.header,
                        color: '#ffffff',
                        padding: '12px 18px',
                        borderRadius: '16px',
                        maxWidth: '85%',
                        display: 'inline-block',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                      } : {
                        backgroundColor: isLightColor(styleConfig.colors.messageBackground) 
                          ? 'rgba(0,0,0,0.05)' 
                          : 'rgba(255,255,255,0.1)',
                        color: adaptiveTextColor,
                        padding: '12px 18px',
                        borderRadius: '16px',
                        maxWidth: '100%',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                      }}
                      dangerouslySetInnerHTML={message.isBot ? { __html: linkifyText(message.content) } : undefined}
                    >
                      {!message.isBot ? message.content : null}
                    </div>

                    {/* Sugestões após mensagem do Bot */}
                    {message.isBot && index === messages.length - 1 && showSuggestionsEnabled && showQuickReplies && !isTyping && !isStreaming && (
                      <div className="mt-4 flex flex-wrap gap-2 premium-fade-in" style={{ animationDelay: '200ms' }}>
                        {smartSuggestions.map((suggestion, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleQuickReply(suggestion)}
                            className="px-4 py-2.5 text-xs font-semibold rounded-xl border-2 transition-all duration-200 hover:scale-105 active:scale-95"
                            style={{ 
                              borderColor: styleConfig.colors.header,
                              color: styleConfig.colors.header,
                              backgroundColor: 'transparent',
                            }}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                
                {/* Streaming Message */}
                {isStreaming && streamingContent && (
                  <div className="premium-fade-in">
                    <span 
                      className="text-xs font-semibold mb-2 block"
                      style={{ color: adaptiveTextColor }}
                    >
                      Assistente
                    </span>
                    <div
                      className="text-sm leading-relaxed prose prose-sm max-w-none bot-message-content"
                      style={{ 
                        backgroundColor: isLightColor(styleConfig.colors.messageBackground) 
                          ? 'rgba(0,0,0,0.05)' 
                          : 'rgba(255,255,255,0.1)',
                        color: adaptiveTextColor,
                        padding: '12px 18px',
                        borderRadius: '16px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                      }}
                      dangerouslySetInnerHTML={{ __html: linkifyText(streamingContent) }}
                    />
                    <span 
                      className="inline-block w-0.5 h-4 ml-0.5 animate-pulse"
                      style={{ backgroundColor: styleConfig.colors.header }}
                    />
                  </div>
                )}
                
                {/* Typing Indicator Premium */}
                {isTyping && !isStreaming && (
                  <div className="premium-fade-in">
                    <span 
                      className="text-xs font-semibold mb-2 block"
                      style={{ color: adaptiveTextColor }}
                    >
                      Assistente
                    </span>
                    <div className="flex items-center gap-1.5 py-2">
                      <span 
                        className="w-2 h-2 rounded-full animate-bounce"
                        style={{ backgroundColor: styleConfig.colors.header, animationDelay: '0ms' }}
                      />
                      <span 
                        className="w-2 h-2 rounded-full animate-bounce"
                        style={{ backgroundColor: styleConfig.colors.header, animationDelay: '150ms' }}
                      />
                      <span 
                        className="w-2 h-2 rounded-full animate-bounce"
                        style={{ backgroundColor: styleConfig.colors.header, animationDelay: '300ms' }}
                      />
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Input Area Premium */}
            <div className="p-4 flex-shrink-0">
              {/* Alerta de bloqueio - aparece quando saldo esgotado */}
              {(chatbot.bloqueado || (chatbot.saldo_bbs !== undefined && chatbot.saldo_bbs <= 0)) && (
                <div 
                  className="mb-3 px-4 py-3 rounded-xl text-sm flex items-center gap-2"
                  style={{
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: '#dc2626'
                  }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  <span className="font-medium">Saldo esgotado. Entre em contacto com o administrador para recarregar.</span>
                </div>
              )}
              
              <div 
                className="flex items-end gap-3 px-4 py-3 rounded-2xl transition-all"
                style={{ 
                  backgroundColor: isLightColor(styleConfig.colors.messageBackground) 
                    ? 'rgba(0,0,0,0.04)' 
                    : 'rgba(255,255,255,0.08)',
                  border: `1px solid ${isLightColor(styleConfig.colors.messageBackground) ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)'}`,
                  opacity: (chatbot.bloqueado || (chatbot.saldo_bbs !== undefined && chatbot.saldo_bbs <= 0)) ? 0.5 : 1,
                }}
              >
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    // Auto-grow textarea
                    e.target.style.height = 'auto';
                    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      // Enter sem shift = nova linha
                    } else if (e.key === 'Enter' && e.ctrlKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={
                    (chatbot.bloqueado || (chatbot.saldo_bbs !== undefined && chatbot.saldo_bbs <= 0))
                      ? "Chat desativado - saldo esgotado"
                      : "Digite sua mensagem..."
                  }
                  className="flex-1 bg-transparent border-none outline-none text-sm resize-none min-h-[24px] max-h-[120px]"
                  style={{ color: adaptiveTextColor }}
                  disabled={isTyping || isStreaming || chatbot.bloqueado || (chatbot.saldo_bbs !== undefined && chatbot.saldo_bbs <= 0)}
                  rows={1}
                />
                <button 
                  onClick={() => handleSendMessage()}
                  disabled={isTyping || isStreaming || !input.trim() || chatbot.bloqueado || (chatbot.saldo_bbs !== undefined && chatbot.saldo_bbs <= 0)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl font-medium text-sm transition-all duration-200 hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
                  style={{ 
                    backgroundColor: styleConfig.colors.header,
                    color: '#ffffff',
                  }}
                >
                  <Send className="w-4 h-4" />
                  <span>Enviar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Mode Footer se houver múltiplos modos */}
          {availableModes.length > 1 && (
            <div className="px-4 pb-4 flex justify-center gap-2">
              {availableModes.map((mode) => {
                const Icon = mode.icon;
                const isActive = activeMode === mode.key;
                return (
                  <button
                    key={mode.key}
                    onClick={() => setActiveMode(mode.key)}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-all ${
                      isActive ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white/80'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {mode.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
