import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import ChatbotInlineChat from '@/components/Chatbots/ChatbotInlineChat';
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

export default function ChatbotInline() {
  const { id } = useParams<{ id: string }>();
  const [chatbot, setChatbot] = useState<Chatbot | null>(null);
  
  // CRITICAL: Declare ALL hooks at the top BEFORE any early returns
  const sessionIdRef = useRef<string>('');

  // Generate NEW session ID on first call (each page load = new session)
  const getSessionId = useCallback(() => {
    if (!id) return '';
    // Generate new session only once per page load
    if (!sessionIdRef.current) {
      sessionIdRef.current = getChatSessionId(id, 'inline');
      console.log('📍 Inline - Sessão criada no carregamento:', sessionIdRef.current);
    }
    return sessionIdRef.current;
  }, [id]);

  const handleNewConversation = useCallback(() => {
    if (!id) return;
    sessionIdRef.current = resetChatSession(id, 'inline');
    console.log('🔄 Inline - Nova conversa iniciada:', sessionIdRef.current);
  }, [id]);

  const fetchChatbot = async () => {
    try {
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

      setChatbot(transformedChatbot);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const handleSendMessage = async (message: string, mode: string) => {
    if (!chatbot) return;

    try {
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

  useEffect(() => {
    if (id) {
      fetchChatbot();
      
      // Set up real-time subscription for chatbot updates
      const subscription = supabase
        .channel(`chatbot-changes-inline-${id}`)
        .on('postgres_changes', 
          { 
            event: 'UPDATE', 
            schema: 'public', 
            table: 'chatbots',
            filter: `id=eq.${id}`
          }, 
          (payload) => {
            console.log('🔄 Chatbot updated via real-time, refreshing inline chat...', payload);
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

  // Apply clean inline styles and responsive design with chatbot theme
  useEffect(() => {
    // Preserve previous document styles (avoid leaking styling to other routes)
    const prevBodyStyles = {
      margin: document.body.style.margin,
      padding: document.body.style.padding,
      fontFamily: document.body.style.fontFamily,
      minHeight: document.body.style.minHeight,
      height: document.body.style.height,
      overflow: document.body.style.overflow,
      background: document.body.style.background,
    };
    const prevHtmlHeight = document.documentElement.style.height;

    document.documentElement.style.height = '100%';
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    document.body.style.fontFamily = 'Inter, sans-serif';
    document.body.style.height = '100%';
    document.body.style.minHeight = '100%';
    document.body.style.overflow = 'hidden';
    // Let the inline widget control its own background (needed for light/dark toggle)
    document.body.style.background = 'transparent';

    // Responsive CSS for container adaptation - PROFESSIONAL FULLSCREEN
    const styleElement = document.createElement('style');
    styleElement.textContent = `
      * { box-sizing: border-box; }

      html, body, #root {
        height: 100%;
        width: 100%;
        margin: 0;
        padding: 0;
        overflow: hidden;
      }

      .inline-chatbot-container {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        background: transparent;
      }

      /* Use dynamic viewport height for mobile browsers (accounts for address bar) */
      @supports (height: 100dvh) {
        .inline-chatbot-container {
          height: 100dvh;
        }
      }

      /* Ensure child components fill the container */
      .inline-chatbot-container > * {
        flex: 1;
        min-height: 0;
        width: 100%;
      }
    `;
    document.head.appendChild(styleElement);

    return () => {
      if (styleElement.parentNode) {
        styleElement.parentNode.removeChild(styleElement);
      }

      document.documentElement.style.height = prevHtmlHeight;
      document.body.style.margin = prevBodyStyles.margin;
      document.body.style.padding = prevBodyStyles.padding;
      document.body.style.fontFamily = prevBodyStyles.fontFamily;
      document.body.style.minHeight = prevBodyStyles.minHeight;
      document.body.style.height = prevBodyStyles.height;
      document.body.style.overflow = prevBodyStyles.overflow;
      document.body.style.background = prevBodyStyles.background;
    };
  }, [chatbot]);

  if (!chatbot) {
    return (
      <div className="inline-chatbot-container">
        <div className="flex items-center justify-center h-full">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="inline-chatbot-container">
      <ChatbotInlineChat
        chatbot={chatbot}
        onSendMessage={handleSendMessage}
        styleConfig={chatbot.style_config}
        onNewConversation={handleNewConversation}
      />
    </div>
  );
}
