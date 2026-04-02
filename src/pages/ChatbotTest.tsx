import { useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import ChatbotIframeWidget from '@/components/Chatbots/ChatbotIframeWidget';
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
    iconStyle: 'circular' | 'square' | 'ghost';
    iconAnimation: 'pulse' | 'bounce' | 'float' | 'none' | 'spin' | 'ping' | 'wiggle';
    openAnimation: 'fade' | 'slide' | 'scale' | 'flip' | 'zoom';
    borderRadius: number;
    borderColor: string;
    shadowType: 'none' | 'soft' | 'strong' | 'glow' | 'neon';
    theme: 'light' | 'dark' | 'auto';
    backgroundTransparent?: boolean;
    colors: {
      primary: string;
      secondary: string;
      accent: string;
      background: string;
      text: string;
    };
  };
}

export default function ChatbotTest() {
  const { id } = useParams<{ id: string }>();
  const [chatbot, setChatbot] = useState<Chatbot | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  console.log('ChatbotTest component loaded with ID:', id);

  useEffect(() => {
    if (id) {
      fetchChatbot();
    }
  }, [id]);

  // Aplicar tema sempre light para teste
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    document.body.style.backgroundColor = 'transparent';
  }, []);

  const fetchChatbot = async () => {
    try {
      console.log('Fetching chatbot with ID:', id);
      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from('chatbots')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      console.log('Supabase response:', { data, error });

      if (error) {
        console.error('Supabase error:', error);
        setError(`Erro ao buscar chatbot: ${error.message}`);
        setLoading(false);
        return;
      }

      if (!data) {
        console.error('No chatbot found with ID:', id);
        setError('Chatbot não encontrado');
        setLoading(false);
        return;
      }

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
        style_config: data.style_config as any || {
          position: 'bottom-right',
          offset: { x: 20, y: 20 },
          iconStyle: 'circular',
          iconAnimation: 'pulse',
          openAnimation: 'fade',
          borderRadius: 50,
          borderColor: '#3CB351',
          shadowType: 'soft',
          theme: 'light',
          backgroundTransparent: true,
          colors: {
            primary: '#3CB351',
            secondary: '#F4B400',
            accent: '#1A1A1A',
            background: 'transparent',
            text: '#000000'
          }
        }
      };

      console.log('Transformed chatbot:', transformedChatbot);
      setChatbot(transformedChatbot);
      setLoading(false);
    } catch (error) {
      console.error('Error in fetchChatbot:', error);
      setError(`Erro inesperado: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
      setLoading(false);
    }
  };

  const handleSendMessage = async (message: string, mode: string) => {
    if (!chatbot) return 'Chatbot não carregado';

    try {
      const response = await supabase.functions.invoke('chat-claude', {
        body: {
          message,
          chatbotId: chatbot.id,
          mode,
          systemPrompt: chatbot.system_prompt,
          temperature: chatbot.temperatura,
          urlBase: chatbot.url_base,
          userId: 'test-user'
        }
      });

      if (response.error) {
        console.error('Supabase function error:', response.error);
        return 'Erro ao processar mensagem. Verifique a configuração da Claude API.';
      }

      return response.data?.response || 'Resposta vazia do chatbot.';
    } catch (error) {
      console.error('Error sending message:', error);
      return 'Erro ao processar mensagem. Tente novamente.';
    }
  };

  if (loading) {
    return (
      <div style={{ 
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(255,255,255,0.9)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000
      }}>
        <div style={{
          backgroundColor: 'white',
          padding: '30px',
          borderRadius: '15px',
          boxShadow: '0 8px 25px rgba(0,0,0,0.15)',
          textAlign: 'center',
          maxWidth: '400px'
        }}>
          <div style={{ 
            fontSize: '16px', 
            color: '#333',
            marginBottom: '10px'
          }}>
            🔍 Carregando Teste do Chatbot
          </div>
          <div style={{ fontSize: '14px', color: '#666' }}>
            ID: {id}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ 
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(255,255,255,0.9)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000
      }}>
        <div style={{
          backgroundColor: 'white',
          padding: '30px',
          borderRadius: '15px',
          boxShadow: '0 8px 25px rgba(0,0,0,0.15)',
          textAlign: 'center',
          maxWidth: '400px',
          border: '2px solid #ef4444'
        }}>
          <div style={{ 
            fontSize: '16px', 
            color: '#ef4444',
            marginBottom: '10px'
          }}>
            ❌ Erro no Teste
          </div>
          <div style={{ fontSize: '14px', color: '#666', marginBottom: '15px' }}>
            {error}
          </div>
          <button 
            onClick={() => window.close()}
            style={{
              padding: '8px 16px',
              backgroundColor: '#3CB351',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Fechar
          </button>
        </div>
      </div>
    );
  }

  if (!chatbot) {
    return (
      <div style={{ 
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(255,255,255,0.9)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000
      }}>
        <div style={{
          backgroundColor: 'white',
          padding: '30px',
          borderRadius: '15px',
          boxShadow: '0 8px 25px rgba(0,0,0,0.15)',
          textAlign: 'center',
          maxWidth: '400px'
        }}>
          <div style={{ 
            fontSize: '16px', 
            color: '#f59e0b',
            marginBottom: '10px'
          }}>
            ⚠️ Chatbot Não Encontrado
          </div>
          <div style={{ fontSize: '14px', color: '#666' }}>
            Não foi possível carregar o chatbot com ID: {id}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ 
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'transparent',
      zIndex: 1000
    }}>
      <ChatbotIframeWidget
        chatbot={chatbot}
        styleConfig={{
          position: chatbot.style_config?.position || 'bottom-right',
          offset: chatbot.style_config?.offset || { x: 20, y: 20 },
          iconStyle: (chatbot.style_config?.iconStyle === 'circular' || chatbot.style_config?.iconStyle === 'square') ? chatbot.style_config.iconStyle : 'circular',
          iconSize: 60,
          iconAnimation: chatbot.style_config?.iconAnimation || 'pulse',
          openAnimation: (chatbot.style_config?.openAnimation === 'fade' || chatbot.style_config?.openAnimation === 'slide' || chatbot.style_config?.openAnimation === 'scale') ? chatbot.style_config.openAnimation : 'fade',
          borderWidth: 0,
          theme: chatbot.style_config?.theme || 'light',
          backgroundTransparent: chatbot.style_config?.backgroundTransparent || false,
          removeShadow: false,
          colors: {
            header: chatbot.style_config?.colors?.primary || '#3CB351',
            messageBackground: '#F8F9FA',
            text: chatbot.style_config?.colors?.text || '#1A1A1A'
          }
        }}
        isExpanded={isExpanded}
        onToggleExpanded={() => setIsExpanded(!isExpanded)}
        onSendMessage={handleSendMessage}
      />
    </div>
  );
}
