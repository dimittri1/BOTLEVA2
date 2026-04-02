import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import ChatbotIframeWidget from '@/components/Chatbots/ChatbotIframeWidget';
import { getChatSessionId, resetChatSession } from '@/utils/session';
import { resolveAppAssetUrl } from '@/utils/urls';

interface Chatbot {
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
  url_base?: string;
  iframe_config: {
    allowedModes: string[];
    defaultMode: string;
    extendEnabled: boolean;
    autoGreeting?: boolean;
    greetingType?: 'inline' | 'balloon' | 'highlight';
    customGreetingText?: string;
    showGreetingAvatar?: boolean;
  };
  response_format: {
    markdown: boolean;
    links: boolean;
  };
  bloqueado?: boolean;
  saldo_bbs?: number;
  style_config?: {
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
  };
  about_config?: {
    description: string;
    subtitle: string;
    specialties: string[];
    functionalities: string[];
  };
  custom_suggestions?: string[];
}

export default function ChatbotEmbedOnly() {
  const { id } = useParams<{ id: string }>();
  const [chatbot, setChatbot] = useState<Chatbot | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const sessionIdRef = useRef<string>('');

  console.log('🚀 IFRAME PÚBLICO CARREGANDO - ID:', id);
  console.log('🌍 URL ATUAL:', window.location.href);
  console.log('📍 ORIGEM:', window.location.origin);

  // Generate NEW session ID on first call (each page load = new session)
  const getSessionId = useCallback(() => {
    if (!chatbot?.id) return '';
    // Generate new session only once per page load
    if (!sessionIdRef.current) {
      sessionIdRef.current = getChatSessionId(chatbot.id, 'embed-only');
      console.log('📍 EmbedOnly - Sessão criada no carregamento:', sessionIdRef.current);
    }
    return sessionIdRef.current;
  }, [chatbot?.id]);

  // Reset session for new conversation
  const handleNewConversation = useCallback(() => {
    if (!chatbot?.id) return;
    sessionIdRef.current = resetChatSession(chatbot.id, 'embed-only');
    console.log('🔄 Nova conversa iniciada, novo sessionId:', sessionIdRef.current);
  }, [chatbot?.id]);

  console.log('🚀 IFRAME PÚBLICO CARREGANDO - ID:', id);
  console.log('🌍 URL ATUAL:', window.location.href);
  console.log('📍 ORIGEM:', window.location.origin);

  useEffect(() => {
    if (id) {
      console.log('🎯 Buscando chatbot para iframe público:', id);
      fetchChatbot();
      
      // Set up real-time subscription for chatbot updates
      const subscription = supabase
        .channel('chatbot-changes')
        .on('postgres_changes', 
          { 
            event: 'UPDATE', 
            schema: 'public', 
            table: 'chatbots',
            filter: `id=eq.${id}`
          }, 
          (payload) => {
            console.log('Chatbot updated, refreshing embed...', payload);
            // Refetch chatbot data when updated
            fetchChatbot();
          }
        )
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [id]);

  // Refresh chatbot data when URL changes (for cache busting)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const version = urlParams.get('v');
    const refresh = urlParams.get('r');
    const styleHash = urlParams.get('s');
    
    if (id && (version || refresh || styleHash)) {
      console.log('🔄 Cache busting detected, reloading chatbot:', { version, refresh, styleHash });
      fetchChatbot();
    }
  }, [window.location.search, id]);

  // Configuração mínima para iframe isolado - SEMPRE transparente
  useEffect(() => {
    // Marcar como modo embed para CSS transparente
    document.documentElement.classList.add('embed-mode');
    
    // Forçar tema light sempre
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
    
    // Configuração IMEDIATA para garantir que o iframe seja transparente
    document.documentElement.style.cssText = 'margin:0!important;padding:0!important;background:transparent!important;background-color:transparent!important;width:100%!important;height:100%!important;';
    document.body.style.cssText = 'margin:0!important;padding:0!important;background:transparent!important;background-color:transparent!important;width:100%!important;height:100%!important;overflow:visible!important;font-family:Inter,sans-serif;';
    
    // Garantir root transparente
    const root = document.getElementById('root');
    if (root) {
      root.style.cssText = 'background:transparent!important;background-color:transparent!important;width:100%!important;height:100%!important;';
    }

    // Prevenir cache com meta tags
    const preventCacheMeta = document.createElement('meta');
    preventCacheMeta.httpEquiv = 'Cache-Control';
    preventCacheMeta.content = 'no-cache, no-store, must-revalidate';
    document.head.appendChild(preventCacheMeta);
    
    const pragmaMeta = document.createElement('meta');
    pragmaMeta.httpEquiv = 'Pragma';
    pragmaMeta.content = 'no-cache';
    document.head.appendChild(pragmaMeta);
    
    const expiresMeta = document.createElement('meta');
    expiresMeta.httpEquiv = 'Expires';
    expiresMeta.content = '0';
    document.head.appendChild(expiresMeta);

    // Estilo mínimo para o iframe do chatbot
    const iframeStyle = document.createElement('style');
    iframeStyle.id = 'embed-only-transparent-styles';
    iframeStyle.textContent = `
      * {
        box-sizing: border-box;
      }
      html, body, #root {
        background: transparent !important;
        background-color: transparent !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        height: 100% !important;
      }

      .chatbot-iframe-container {
        background: transparent !important;
        pointer-events: none;
      }

      .chatbot-widget {
        pointer-events: auto;
      }

      .light {
        --background: 0 0% 100%;
        --foreground: 222.2 84% 4.9%;
        --card: 0 0% 100%;
        --card-foreground: 222.2 84% 4.9%;
        --popover: 0 0% 100%;
        --popover-foreground: 222.2 84% 4.9%;
        --primary: 142 71% 45%;
        --primary-foreground: 0 0% 98%;
        --secondary: 210 40% 96%;
        --secondary-foreground: 222.2 84% 4.9%;
        --muted: 210 40% 96%;
        --muted-foreground: 215.4 16.3% 46.9%;
        --accent: 210 40% 96%;
        --accent-foreground: 222.2 84% 4.9%;
        --destructive: 0 84.2% 60.2%;
        --destructive-foreground: 210 40% 98%;
        --border: 214.3 31.8% 91.4%;
        --input: 214.3 31.8% 91.4%;
        --ring: 142 71% 45%;
      }
    `;
    
    document.head.appendChild(iframeStyle);

    return () => {
      document.documentElement.classList.remove('embed-mode');
      if (iframeStyle && document.head.contains(iframeStyle)) {
        document.head.removeChild(iframeStyle);
      }
    };
  }, []);

  const fetchChatbot = async () => {
    try {
      // Force fresh data by adding timestamp
      const timestamp = Date.now();
      
      const { data, error } = await supabase
        .from('chatbots')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching chatbot:', error);
        return;
      }

      if (!data) {
        console.error('Chatbot not found');
        return;
      }

      const styleConfig = data.style_config as any;
      
      console.log('🎨 EMBED STYLE DEBUG - RAW DATA:', {
        raw_style_config: data.style_config,
        parsed_iconSize: styleConfig?.iconSize,
        parsed_headerColor: styleConfig?.colors?.header,
        parsed_messageBackground: styleConfig?.colors?.messageBackground,
        parsed_removeShadow: styleConfig?.removeShadow,
        chatbot_id: data.id
      });

      // Transform data to match our interface
      const transformedChatbot: Chatbot = {
        id: data.id,
        nome: data.nome,
        icone_url: resolveAppAssetUrl(data.icone_url),
        modos: data.modos as any || { inicio: true, conversa: true, ajuda: true },
        modo_conteudos: data.modo_conteudos as any || { inicio: '', ajuda: '', conversa: '' },
        system_prompt: data.system_prompt,
        temperatura: data.temperatura || 0.7,
        url_base: data.url_base,
        iframe_config: data.iframe_config as any || { allowedModes: ['conversa'], defaultMode: 'conversa', extendEnabled: false },
        response_format: data.response_format as any || { markdown: true, links: true },
        about_config: data.about_config as any || { description: '', subtitle: '', specialties: [], functionalities: [] },
        custom_suggestions: data.custom_suggestions || [],
        style_config: data.style_config as any || {
          position: 'bottom-right',
          offset: { x: 20, y: 20 },
          iconStyle: 'circular',
          iconSize: 60,
          iconAnimation: 'pulse',
          openAnimation: 'fade',
          borderWidth: 0,
          animationSpeed: 'medium',
          theme: 'light',
          backgroundTransparent: false,
          removeShadow: false,
          borderRadius: 8,
          colors: {
            header: '#3CB351',
            messageBackground: '#F8F9FA',
            text: '#1A1A1A'
          }
        }
      };

      console.log('🎨 Loaded chatbot embed with fresh style data:', {
        iconSize: transformedChatbot.style_config?.iconSize,
        headerColor: transformedChatbot.style_config?.colors?.header,
        messageBackgroundColor: transformedChatbot.style_config?.colors?.messageBackground,
        textColor: transformedChatbot.style_config?.colors?.text,
        removeShadow: transformedChatbot.style_config?.removeShadow,
        timestamp: Date.now()
      });
      setChatbot(transformedChatbot);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const handleSendMessage = async (message: string, mode: string) => {
    if (!chatbot) return;

    try {
      console.log('Sending message to edge function:', {
        message,
        chatbotId: chatbot.id,
        mode,
        temperature: chatbot.temperatura
      });

      const { data, error } = await supabase.functions.invoke('chat-claude', {
        body: {
          message,
          chatbotId: chatbot.id,
          mode,
          systemPrompt: chatbot.system_prompt,
          temperature: chatbot.temperatura,
          urlBase: chatbot.url_base,
          origin: 'iframe',
          sessionId: getSessionId(),
          parentReferrer: document.referrer || '',
          pageUrl: window.location.href
        }
      });

      if (error) {
        throw new Error(error.message || 'Erro ao processar mensagem');
      }

      return (data as any)?.response;
    } catch (error) {
      console.error('Error sending message:', error);
      throw new Error('Erro ao processar mensagem. Tente novamente.');
    }
  };

  if (!chatbot) {
    return null;
  }

  const containerPosition = chatbot.style_config?.position === 'bottom-left' ? 'left' : 'right';

  return (
    <div className="chatbot-iframe-container" style={{
      width: isExpanded ? '100vw' : 'auto', 
      height: isExpanded ? '100vh' : 'auto', 
      backgroundColor: 'transparent',
      position: 'fixed',
      bottom: 0,
      ...(containerPosition === 'left' ? { left: 0 } : { right: 0 }),
      pointerEvents: 'auto',
      zIndex: 2147483647,
    }}>
      <ChatbotIframeWidget
        key={`embed-only-${chatbot.id}`}
        chatbot={{
          ...chatbot,
          bloqueado: chatbot.bloqueado,
          saldo_bbs: chatbot.saldo_bbs
        }}
        styleConfig={{
          position: chatbot.style_config?.position ?? 'bottom-right',
          offset: chatbot.style_config?.offset ?? { x: 20, y: 20 },
          iconStyle: chatbot.style_config?.iconStyle ?? 'circular',
          iconSize: Number(chatbot.style_config?.iconSize) || 60,
          iconAnimation: chatbot.style_config?.iconAnimation ?? 'pulse',
          openAnimation: chatbot.style_config?.openAnimation ?? 'fade',
          borderWidth: Number(chatbot.style_config?.borderWidth) || 0,
          animationSpeed: chatbot.style_config?.animationSpeed ?? 'medium',
          theme: chatbot.style_config?.theme ?? 'light',
          backgroundTransparent: Boolean(chatbot.style_config?.backgroundTransparent),
          removeShadow: Boolean(chatbot.style_config?.removeShadow),
          borderRadius: Number(chatbot.style_config?.borderRadius) || 8,
          colors: {
            header: (chatbot.style_config?.colors?.header) || '#3CB351',
            messageBackground: (chatbot.style_config?.colors?.messageBackground) || '#F8F9FA',
            text: (chatbot.style_config?.colors?.text) || '#1A1A1A'
          }
        }}
        isExpanded={isExpanded}
        onToggleExpanded={() => setIsExpanded(!isExpanded)}
        onSendMessage={handleSendMessage}
        onNewConversation={handleNewConversation}
      />
    </div>
  );
}
