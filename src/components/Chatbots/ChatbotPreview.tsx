import { useState, useEffect, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import ChatbotIframeWidget from './ChatbotIframeWidget';
import { buildPublicTestUrl, buildPublicWidgetEmbedCode } from '@/utils/embed';

interface ChatbotPreviewProps {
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
  };
}

export default function ChatbotPreview({ chatbot }: ChatbotPreviewProps) {
  const { toast } = useToast();
  const [isExpanded, setIsExpanded] = useState(false);

  // Configuração de estilo padrão se não existir
  const styleConfig = useMemo(() => {
    return chatbot.style_config || {
      position: 'bottom-right' as const,
      offset: { x: 20, y: 20 },
      iconStyle: 'circular' as const,
      iconSize: 60,
      iconAnimation: 'pulse' as const,
      openAnimation: 'fade' as const,
      borderWidth: 0,
      animationSpeed: 'medium' as const,
      theme: 'light' as const,
      backgroundTransparent: false,
      removeShadow: false,
      borderRadius: 8,
      colors: {
        header: '#3CB351',
        messageBackground: '#F8F9FA',
        text: '#1A1A1A'
      }
    };
  }, [chatbot.style_config]);

  // Força re-renderização quando as configurações mudarem
  const configHash = useMemo(() => {
    return JSON.stringify(chatbot);
  }, [chatbot]);

  const handleSendMessage = async (message: string, mode: string) => {
    try {
      // Importar supabase client
      const { supabase } = await import('@/integrations/supabase/client');
      
      const response = await supabase.functions.invoke('chat-claude', {
        body: {
          chatbotId: chatbot.id,
          message: message,
          mode: mode,
          temperature: chatbot.temperatura,
          systemPrompt: chatbot.system_prompt,
          urlBase: chatbot.url_base,
          userId: 'preview-user'
        }
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      return response.data?.response || 'Desculpe, não consegui processar sua mensagem.';
    } catch (error) {
      console.error('Error in preview chat:', error);
      throw new Error('Erro ao enviar mensagem. Verifique se a chave da Claude está configurada.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <h3 className="text-lg font-semibold mb-2">Preview ao Vivo</h3>
        <p className="text-sm text-muted-foreground mb-3">
          Veja como seu chatbot ficará em tempo real
        </p>
        <div className="flex gap-2 justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(buildPublicTestUrl(chatbot.id), '_blank')}
            className="text-xs"
          >
            🚀 Testar Iframe
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const iframeCode = buildPublicWidgetEmbedCode(chatbot.id);
              navigator.clipboard.writeText(iframeCode);
              toast({
                title: "Código copiado!",
                description: "Cole o código em seu site para exibir o chatbot.",
              });
            }}
            className="text-xs"
          >
            📋 Copiar Código
          </Button>
        </div>
      </div>

      {/* Preview em tempo real usando o ChatbotIframeWidget real */}
      <div className="relative w-full h-96 bg-gray-50 rounded-lg overflow-hidden border">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-indigo-100"></div>
        <ChatbotIframeWidget
          key={`preview-${configHash}-${Date.now()}`}
          chatbot={chatbot}
          styleConfig={styleConfig}
          isExpanded={isExpanded}
          onToggleExpanded={() => setIsExpanded(!isExpanded)}
          onSendMessage={handleSendMessage}
        />
      </div>

      {/* Info */}
      <div className="bg-muted/50 p-3 rounded-lg text-xs space-y-2">
        <div><strong>System Prompt:</strong> {chatbot.system_prompt.slice(0, 100)}...</div>
        <div><strong>Temperatura:</strong> {chatbot.temperatura}</div>
        {chatbot.url_base && <div><strong>URL Base:</strong> {chatbot.url_base}</div>}
        <div><strong>Formatação:</strong> 
          {chatbot.response_format.markdown ? ' Markdown' : ''}
          {chatbot.response_format.links ? ' Links' : ''}
        </div>
        <div><strong>Configurações de Estilo:</strong>
          <div className="grid grid-cols-2 gap-2 mt-1 text-xs">
            <div>Ícone: {styleConfig.iconSize}px ({styleConfig.iconStyle})</div>
            <div>Borda: {styleConfig.borderWidth}px</div>
            <div>Header: {styleConfig.colors.header}</div>
            <div>Mensagens: {styleConfig.colors.messageBackground}</div>
            <div>Texto: {styleConfig.colors.text}</div>
            <div>Sombra: {styleConfig.removeShadow ? 'Removida' : 'Ativa'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
