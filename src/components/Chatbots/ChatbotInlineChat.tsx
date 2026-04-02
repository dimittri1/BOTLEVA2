import { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Send, MessageCircle, HelpCircle, Home, Sparkles, ChevronLeft, Info, ArrowLeft, Moon, Sun, RotateCcw } from 'lucide-react';
import { linkifyText } from "@/lib/utils";
import { resolveAppAssetUrl } from "@/utils/urls";

interface ChatbotInlineChatProps {
  chatbot: any;
  onSendMessage: (message: string, mode: string) => Promise<string>;
  styleConfig?: any;
  onNewConversation?: () => void;
}

interface Message {
  id: string;
  content: string;
  isBot: boolean;
  timestamp: Date;
  mode?: string;
  status?: 'sending' | 'sent' | 'delivered';
}

// Extract clean description from system_prompt
const extractChatbotDescription = (systemPrompt: string, chatbotName: string): string => {
  if (!systemPrompt) return `Assistente virtual ${chatbotName} pronto para ajudá-lo.`;
  
  let cleanText = systemPrompt
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\{[^}]+\}\}/g, '')
    .replace(/new Date\(\)[^}]+/g, '')
    .replace(/Data e Hora Actuais:[^<]*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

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
  
  return capabilities.slice(0, 4);
};

// Smart suggestions based on chatbot's system_prompt
const getSmartSuggestions = (chatbot: any, mode: string): string[] => {
  const systemPrompt = chatbot?.system_prompt?.toLowerCase() || '';
  const chatbotName = chatbot?.nome || 'Assistente';
  
  const suggestions: string[] = [];
  
  if (systemPrompt.includes('lead') || systemPrompt.includes('venda') || systemPrompt.includes('captação') || systemPrompt.includes('cliente')) {
    suggestions.push('Quero conhecer os serviços', 'Solicitar orçamento', 'Falar com consultor');
  } else if (systemPrompt.includes('suporte') || systemPrompt.includes('ajuda') || systemPrompt.includes('atendimento')) {
    suggestions.push('Preciso de suporte', 'Tenho um problema', 'Verificar status');
  } else if (systemPrompt.includes('agenda') || systemPrompt.includes('consulta') || systemPrompt.includes('reserva') || systemPrompt.includes('marcação')) {
    suggestions.push('Agendar consulta', 'Ver horários disponíveis', 'Remarcar compromisso');
  } else if (systemPrompt.includes('pedido') || systemPrompt.includes('compra') || systemPrompt.includes('produto') || systemPrompt.includes('loja')) {
    suggestions.push('Ver meus pedidos', 'Rastrear entrega', 'Fazer novo pedido');
  } else if (systemPrompt.includes('informação') || systemPrompt.includes('perguntas') || systemPrompt.includes('faq')) {
    suggestions.push('Perguntas frequentes', 'Saiba mais sobre nós', 'Contato direto');
  } else {
    switch (mode) {
      case 'inicio':
        suggestions.push(`O que ${chatbotName} pode fazer?`, 'Como funciona?', 'Começar agora');
        break;
      case 'ajuda':
        suggestions.push('Dúvidas frequentes', 'Preciso de ajuda', 'Falar com humano');
        break;
      default:
        suggestions.push('Olá, preciso de ajuda', 'Quais são os serviços?', 'Falar com atendente');
    }
  }
  
  return suggestions.slice(0, 3);
};

export default function ChatbotInlineChat({ chatbot, onSendMessage, styleConfig, onNewConversation }: ChatbotInlineChatProps) {
  // CRITICAL: Start with welcome screen (hasStartedChat = false)
  const [hasStartedChat, setHasStartedChat] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentMode, setCurrentMode] = useState(chatbot?.iframe_config?.defaultMode || 'conversa');
  const [streamingResponse, setStreamingResponse] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(true);
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true); // Dark mode by default
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chatbotIconUrl = resolveAppAssetUrl(chatbot?.icone_url);

  useEffect(() => {
    // Evitar reset silencioso de modo durante uma conversa ativa (ex.: updates de saldo/estilo)
    if (hasStartedChat) return;

    const defaultMode = chatbot?.iframe_config?.defaultMode || 'conversa';
    setCurrentMode(defaultMode);
  }, [chatbot?.id, chatbot?.iframe_config?.defaultMode, hasStartedChat]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingResponse]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Get initial bot message based on mode
  const getInitialBotMessage = () => {
    switch (currentMode) {
      case 'inicio':
        return chatbot.modo_conteudos?.inicio || `Olá! Bem-vindo ao ${chatbot.nome}. Como posso ajudá-lo?`;
      case 'ajuda':
        return chatbot.modo_conteudos?.ajuda || 'Aqui estão algumas informações úteis. Como posso ajudá-lo?';
      case 'conversa':
      default:
        return chatbot.modo_conteudos?.conversa || 'Olá! Estou aqui para ajudar. Como posso te apoiar hoje?';
    }
  };

  // Start chat with initial bot message
  const startChat = () => {
    const initialMessage = getInitialBotMessage();
    setMessages([{
      id: Date.now().toString(),
      content: initialMessage,
      isBot: true,
      timestamp: new Date(),
      mode: currentMode,
      status: 'delivered'
    }]);
    setShowQuickReplies(true);
    setHasStartedChat(true);
  };

  // Handle starting a new conversation (reset session and UI)
  const handleNewConversation = () => {
    // Reset UI state
    setMessages([]);
    setInput('');
    setStreamingResponse('');
    setLoading(false);
    setIsStreaming(false);
    setShowQuickReplies(true);
    setShowInfoPanel(false);
    setHasStartedChat(false);
    
    // Call parent to reset session ID
    if (onNewConversation) {
      onNewConversation();
    }
  };

  const handleSendMessage = async (messageText?: string) => {
    const textToSend = messageText || input.trim();
    if (!textToSend) return;

    // If first message from welcome screen, initialize chat
    const isFirstMessage = !hasStartedChat;
    if (isFirstMessage) {
      const initialMessage = getInitialBotMessage();
      setMessages([{
        id: Date.now().toString(),
        content: initialMessage,
        isBot: true,
        timestamp: new Date(),
        mode: currentMode,
        status: 'delivered'
      }]);
      setHasStartedChat(true);
    }

    setShowQuickReplies(false);

    const userMessage: Message = {
      id: (Date.now() + 1).toString(),
      content: textToSend,
      isBot: false,
      timestamp: new Date(),
      status: 'sending'
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    setIsStreaming(false);
    setStreamingResponse('');

    setTimeout(() => {
      setMessages(prev => prev.map(msg => 
        msg.id === userMessage.id ? { ...msg, status: 'sent' } : msg
      ));
    }, 300);

    try {
      await new Promise(resolve => setTimeout(resolve, 400));
      
      const response = await onSendMessage(textToSend, currentMode);
      
      setLoading(false);
      setIsStreaming(true);
      
      let currentResponse = '';
      const characters = response.split('');
      
      for (let i = 0; i < characters.length; i++) {
        currentResponse += characters[i];
        setStreamingResponse(currentResponse);
        
        const char = characters[i];
        const delay = char === ' ' ? 8 : char.match(/[.!?;:]/) ? 120 : char.match(/[,]/) ? 40 : 10;
        await new Promise(resolve => setTimeout(resolve, delay));
      }

      setIsStreaming(false);
      setStreamingResponse('');

      const botResponse: Message = {
        id: (Date.now() + 2).toString(),
        content: response,
        isBot: true,
        timestamp: new Date(),
        mode: currentMode,
        status: 'delivered'
      };

      setMessages(prev => [...prev, botResponse]);
      setTimeout(() => setShowQuickReplies(true), 500);

    } catch (error) {
      console.error('Error sending message:', error);
      setIsStreaming(false);
      setStreamingResponse('');
      setLoading(false);
      
      const errorMessage: Message = {
        id: Date.now().toString() + '_error',
        content: 'Erro ao processar mensagem. Tente novamente.',
        isBot: true,
        timestamp: new Date(),
        status: 'delivered'
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickReply = (reply: string) => {
    setShowQuickReplies(false);
    handleSendMessage(reply);
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Color helpers
  const isLightColor = (color: string): boolean => {
    try {
      const hex = color.replace('#', '');
      if (hex.length < 6) return true;
      const r = parseInt(hex.substr(0, 2), 16);
      const g = parseInt(hex.substr(2, 2), 16);
      const b = parseInt(hex.substr(4, 2), 16);
      const brightness = (r * 299 + g * 587 + b * 114) / 1000;
      return brightness > 128;
    } catch {
      return true;
    }
  };

  const getAdaptiveTextColor = (bgColor: string): string => {
    return isLightColor(bgColor) ? '#1a1a1a' : '#ffffff';
  };

  const headerColor = styleConfig?.colors?.header || '#D4A537';
  const msgBgColor = styleConfig?.colors?.messageBackground || (isDarkMode ? '#1a1a1a' : '#ffffff');
  const adaptiveTextColor = isDarkMode ? '#ffffff' : '#1a1a1a';
  const smartSuggestions = getSmartSuggestions(chatbot, currentMode);
  const showSuggestionsEnabled = chatbot?.iframe_config?.showSuggestions !== false;

  // Theme colors based on isDarkMode
  const themeColors = {
    bg: isDarkMode ? '#1a1a1a' : '#f8f9fa',
    text: isDarkMode ? '#ffffff' : '#1a1a1a',
    textMuted: isDarkMode ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)',
    inputBg: isDarkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
    inputBorder: isDarkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.1)',
    placeholder: isDarkMode ? 'rgba(255, 255, 255, 0.35)' : 'rgba(0, 0, 0, 0.4)',
    cardBg: isDarkMode ? '#2a2a2a' : '#ffffff',
    msgBubbleBg: isDarkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
  };

  // ============================================================================
  // WELCOME SCREEN - Responsive with theme toggle
  // ============================================================================
  if (!hasStartedChat) {
    return (
      <div
        className="flex flex-col w-full"
        style={{ 
          background: themeColors.bg,
          minHeight: '100dvh',
        }}
      >
        {/* Header with theme toggle */}
        <div className="flex items-center justify-end p-4 flex-shrink-0">
          <button
            type="button"
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 hover:scale-105"
            style={{
              backgroundColor: themeColors.inputBg,
              color: themeColors.text,
            }}
            title={isDarkMode ? 'Modo claro' : 'Modo escuro'}
          >
            {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
        </div>

        {/* Center content - takes remaining space */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-8">
          {/* Avatar with glowing ring */}
          <div className="relative mb-6">
            <div
              className="absolute inset-0 rounded-full blur-2xl opacity-40"
              style={{
                backgroundColor: headerColor,
                transform: 'scale(1.5)',
              }}
            />

            <div
              className="relative w-24 h-24 md:w-28 md:h-28 rounded-full p-1"
              style={{
                background: `linear-gradient(135deg, ${headerColor}, ${headerColor}99)`,
                boxShadow: `0 0 40px ${headerColor}40`,
              }}
            >
              {chatbotIconUrl ? (
                <img
                  src={chatbotIconUrl}
                  alt={chatbot.nome}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full rounded-full flex items-center justify-center"
                  style={{ backgroundColor: themeColors.cardBg }}
                >
                  <MessageCircle className="w-10 h-10" style={{ color: headerColor }} />
                </div>
              )}
            </div>
          </div>

          <h1
            className="text-2xl md:text-3xl font-bold mb-3 text-center"
            style={{ color: headerColor }}
          >
            Olá, sou o {chatbot.nome}.
          </h1>

          <p
            className="text-sm md:text-base text-center mb-10"
            style={{ color: themeColors.textMuted }}
          >
            Como posso ajudar você hoje?
          </p>

          {/* Input centered in content */}
          <div className="w-full max-w-lg">
            <div
              className="flex items-end gap-3 px-4 py-3 rounded-2xl transition-all duration-300"
              style={{
                backgroundColor: themeColors.inputBg,
                border: `1px solid ${themeColors.inputBorder}`,
              }}
            >
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 100) + 'px';
                }}
                onKeyDown={handleKeyDown}
                placeholder="Digite sua mensagem..."
                className="flex-1 bg-transparent border-none outline-none text-sm resize-none min-h-[24px] max-h-[100px] welcome-placeholder"
                style={{ color: themeColors.text }}
                disabled={loading || isStreaming}
                rows={1}
              />
              <button
                type="button"
                onClick={() => handleSendMessage()}
                disabled={loading || isStreaming || !input.trim()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-medium transition-all hover:scale-105 disabled:opacity-50"
                style={{ backgroundColor: headerColor }}
                title="Enviar"
              >
                <Send className="w-4 h-4" />
                <span>Enviar</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom safe area padding */}
        <div 
          className="flex-shrink-0"
          style={{ 
            height: 'calc(60px + env(safe-area-inset-bottom, 0px))',
            background: themeColors.bg,
          }}
        />

        <style>{`
          .welcome-placeholder::placeholder {
            color: ${themeColors.placeholder};
          }
        `}</style>
      </div>
    );
  }

  // ============================================================================
  // CHAT SCREEN - After user starts conversation (new premium design with theme)
  // ============================================================================
  return (
    <>
      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes progressBar {
          0% { width: 0%; }
          50% { width: 70%; }
          100% { width: 100%; }
        }
        .premium-fade-in { animation: fadeSlideIn 0.3s ease-out forwards; }
        .bot-message-content, .bot-message-content * { color: ${themeColors.text} !important; }
        .bot-message-content a { text-decoration: underline !important; color: ${themeColors.text} !important; }
        .chat-label-adaptive { color: ${themeColors.text} !important; }
        .premium-scrollbar::-webkit-scrollbar { width: 4px; }
        .premium-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .premium-scrollbar::-webkit-scrollbar-thumb { background: ${isDarkMode ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)'}; border-radius: 2px; }
        .progress-animation { animation: progressBar 2s ease-in-out infinite; }
        .chat-screen-placeholder::placeholder { color: ${themeColors.placeholder}; }
      `}</style>
      
      <div 
        className="flex flex-col w-full overflow-hidden"
        style={{ 
          background: `linear-gradient(180deg, ${headerColor} 0%, ${headerColor}dd 100%)`,
          minHeight: '100dvh',
          height: '100%',
        }}
      >
        {/* Header with progress indicator */}
        <div className="flex-shrink-0 relative">
          {/* Progress bar when loading */}
          {(loading || isStreaming) && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/20 overflow-hidden">
              <div 
                className="h-full bg-white/60 progress-animation"
              />
            </div>
          )}
          
          <div className="flex items-center justify-between px-4 py-3">
            <button 
              onClick={() => setHasStartedChat(false)}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            
            <div className="flex-1 flex justify-center">
              <span className="text-white font-semibold text-sm">{chatbot.nome}</span>
            </div>
            
            <div className="flex items-center gap-1">
              <button 
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 transition-all"
                title={isDarkMode ? 'Modo claro' : 'Modo escuro'}
              >
                {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button 
                onClick={() => setShowInfoPanel(true)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white/90 hover:bg-white/10 transition-all"
              >
                <Info className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Info Panel */}
        {showInfoPanel && (
          <div 
            className="absolute inset-0 z-20 flex flex-col overflow-hidden"
            style={{ 
              background: `linear-gradient(180deg, ${headerColor} 0%, ${headerColor}ee 100%)`,
            }}
          >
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
            
            <div 
              className="flex-1 mx-3 mb-3 rounded-3xl overflow-hidden flex flex-col transition-colors duration-300"
              style={{ backgroundColor: themeColors.bg }}
            >
              <div 
                className="flex-shrink-0 p-6 pb-4 text-center border-b"
                style={{ borderColor: headerColor + '20' }}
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
                    style={{ backgroundColor: headerColor }}
                  >
                    <MessageCircle className="w-10 h-10 text-white" />
                  </div>
                )}
                <h2 
                  className="text-lg font-bold"
                  style={{ color: themeColors.text }}
                >
                  {chatbot.nome}
                </h2>
                <Badge 
                  className="mt-2"
                  style={{ 
                    backgroundColor: headerColor + '20',
                    color: headerColor
                  }}
                >
                  Assistente Virtual
                </Badge>
              </div>

              <ScrollArea className="flex-1">
                <div className="p-5 space-y-5">
                  <div className="space-y-2">
                    <h3 
                      className="text-sm font-semibold"
                      style={{ color: themeColors.text }}
                    >
                      O que posso fazer:
                    </h3>
                    <p 
                      className="text-sm leading-relaxed opacity-90"
                      style={{ color: themeColors.text }}
                    >
                      {extractChatbotDescription(chatbot.system_prompt, chatbot.nome)}
                    </p>
                  </div>
                  
                  {extractCapabilities(chatbot.system_prompt).length > 0 && (
                    <div className="space-y-2">
                      <h3 
                        className="text-sm font-semibold"
                        style={{ color: themeColors.text }}
                      >
                        Especialidades:
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {extractCapabilities(chatbot.system_prompt).map((cap, i) => (
                          <Badge 
                            key={i}
                            variant="outline"
                            className="text-xs"
                            style={{ 
                              borderColor: headerColor + '40',
                              color: themeColors.text 
                            }}
                          >
                            {cap}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>

              <div className="p-4 border-t space-y-2" style={{ borderColor: headerColor + '20' }}>
                <Button
                  onClick={handleNewConversation}
                  variant="outline"
                  className="w-full flex items-center justify-center gap-2"
                  style={{ 
                    borderColor: headerColor,
                    color: headerColor
                  }}
                >
                  <RotateCcw className="w-4 h-4" />
                  Iniciar nova conversa
                </Button>
                <Button
                  onClick={() => setShowInfoPanel(false)}
                  className="w-full"
                  style={{ 
                    backgroundColor: headerColor,
                    color: '#ffffff'
                  }}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Voltar à Conversa
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Chat Area - fills remaining space */}
        <div 
          className="flex-1 mx-3 mb-3 rounded-3xl overflow-hidden flex flex-col relative min-h-0 transition-colors duration-300"
          style={{ 
            backgroundColor: themeColors.bg,
            marginBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
          }}
        >
          {/* Avatar */}
          <div className="flex-shrink-0 pt-5 pb-3 flex justify-center">
            {chatbotIconUrl ? (
              <img 
                src={chatbotIconUrl} 
                alt={chatbot.nome}
                className="w-14 h-14 rounded-2xl object-cover shadow-md"
              />
            ) : (
              <div 
                className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-md"
                style={{ backgroundColor: headerColor }}
              >
                <MessageCircle className="w-7 h-7 text-white" />
              </div>
            )}
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 px-4 premium-scrollbar">
            <div className="space-y-4 pb-4">
              {messages.map((message, index) => (
                <div
                  key={message.id}
                  className={`premium-fade-in ${message.isBot ? '' : 'flex justify-end'}`}
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  {message.isBot ? (
                    <div className="space-y-1">
                      <span 
                        className="text-xs font-medium chat-label-adaptive"
                        style={{ color: themeColors.text }}
                      >
                        Assistente
                      </span>
                      <div 
                        className="bot-message-content p-4 rounded-2xl rounded-tl-md"
                        style={{
                          backgroundColor: themeColors.msgBubbleBg,
                        }}
                      >
                        <div 
                          className="text-sm leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: linkifyText(message.content) }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1 max-w-[85%]">
                      <span 
                        className="text-xs font-medium text-right block chat-label-adaptive"
                        style={{ color: themeColors.text }}
                      >
                        Você
                      </span>
                      <div 
                        className="p-4 rounded-2xl rounded-tr-md text-white"
                        style={{ backgroundColor: headerColor }}
                      >
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* Streaming response */}
              {isStreaming && streamingResponse && (
                <div className="space-y-1 premium-fade-in">
                  <span 
                    className="text-xs font-medium chat-label-adaptive"
                    style={{ color: themeColors.text }}
                  >
                    Assistente
                  </span>
                  <div 
                    className="bot-message-content p-4 rounded-2xl rounded-tl-md"
                    style={{
                      backgroundColor: themeColors.msgBubbleBg,
                    }}
                  >
                    <div 
                      className="text-sm leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: linkifyText(streamingResponse) }}
                    />
                    <span 
                      className="inline-block w-0.5 h-4 ml-0.5 animate-pulse"
                      style={{ backgroundColor: headerColor }}
                    />
                  </div>
                </div>
              )}

              {/* Loading */}
              {loading && !isStreaming && (
                <div className="space-y-1 premium-fade-in">
                  <span 
                    className="text-xs font-medium chat-label-adaptive"
                    style={{ color: themeColors.text }}
                  >
                    Assistente
                  </span>
                  <div 
                    className="p-4 rounded-2xl rounded-tl-md"
                    style={{
                      backgroundColor: themeColors.msgBubbleBg,
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex space-x-1">
                        <div 
                          className="w-2 h-2 rounded-full animate-bounce"
                          style={{ backgroundColor: headerColor, animationDelay: '0ms' }}
                        />
                        <div 
                          className="w-2 h-2 rounded-full animate-bounce"
                          style={{ backgroundColor: headerColor, animationDelay: '150ms' }}
                        />
                        <div 
                          className="w-2 h-2 rounded-full animate-bounce"
                          style={{ backgroundColor: headerColor, animationDelay: '300ms' }}
                        />
                      </div>
                      <span 
                        className="text-xs chat-label-adaptive"
                        style={{ color: themeColors.text }}
                      >
                        digitando...
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Quick Replies */}
          {showSuggestionsEnabled && showQuickReplies && messages.length > 0 && !loading && !isStreaming && (
            <div className="px-4 py-3 flex flex-wrap gap-2 border-t" style={{ borderColor: headerColor + '15' }}>
              {smartSuggestions.map((suggestion, i) => (
                <button
                  key={i}
                  onClick={() => handleQuickReply(suggestion)}
                  className="text-xs px-3 py-2 rounded-xl transition-all hover:scale-105"
                  style={{ 
                    backgroundColor: headerColor + '15',
                    color: themeColors.text,
                    border: `1px solid ${headerColor}30`,
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="flex-shrink-0 p-4 border-t" style={{ borderColor: headerColor + '15' }}>
            <div 
              className="flex items-center gap-3 px-4 py-3 rounded-2xl transition-colors duration-300"
              style={{ 
                backgroundColor: themeColors.inputBg,
                border: `1px solid ${themeColors.inputBorder}`,
              }}
            >
              <textarea
                ref={textareaRef}
                value={input}
                onChange={handleTextareaChange}
                onKeyDown={handleKeyDown}
                placeholder="Digite sua mensagem..."
                className="flex-1 bg-transparent border-none outline-none text-sm resize-none min-h-[24px] max-h-[120px] chat-screen-placeholder"
                style={{ color: themeColors.text }}
                disabled={loading || isStreaming}
                rows={1}
              />
              <button 
                onClick={() => handleSendMessage()}
                disabled={loading || isStreaming || !input.trim()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-medium transition-all hover:scale-105 disabled:opacity-50"
                style={{ backgroundColor: headerColor }}
              >
                <Send className="w-4 h-4" />
                <span>Enviar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
