import { useState, useEffect, useRef } from 'react';
import { getChatSessionId } from '@/utils/session';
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Send, Bot, MessageCircle, HelpCircle, Home, Settings, AlertTriangle, Coins } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { resolveAppAssetUrl } from "@/utils/urls";

interface ChatbotChatProps {
  isOpen: boolean;
  onClose: () => void;
  onRecharge?: () => void;
  chatbot: {
    id: string;
    nome: string;
    icone_url?: string;
    system_prompt: string;
    url_base?: string;
    temperatura: number;
    saldo_bbs?: number;
    bloqueado?: boolean;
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
  };
}

interface Message {
  id: string;
  content: string;
  isBot: boolean;
  timestamp: Date;
  mode?: string;
}

export default function ChatbotChat({ isOpen, onClose, onRecharge, chatbot }: ChatbotChatProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeMode, setActiveMode] = useState('conversa');
  const [currentTemp, setCurrentTemp] = useState(chatbot?.temperatura || 0.7);
  const [showSettings, setShowSettings] = useState(false);
  const [isBlocked, setIsBlocked] = useState(chatbot?.bloqueado || false);
  const [currentSaldo, setCurrentSaldo] = useState(chatbot?.saldo_bbs || 0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatbotIconUrl = resolveAppAssetUrl(chatbot?.icone_url);

  // Atualizar estado de bloqueio quando chatbot mudar
  useEffect(() => {
    if (chatbot) {
      setIsBlocked(chatbot.bloqueado || (chatbot.saldo_bbs !== undefined && chatbot.saldo_bbs <= 0));
      setCurrentSaldo(chatbot.saldo_bbs || 0);
    }
  }, [chatbot?.bloqueado, chatbot?.saldo_bbs]);

  useEffect(() => {
    if (isOpen && chatbot) {
      // Inicializar conversa com mensagem baseada no modo ativo
      initializeChat();
    }
  }, [isOpen, activeMode, chatbot]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const initializeChat = () => {
    if (!chatbot) return;
    
    let initialMessage = '';
    
    switch (activeMode) {
      case 'inicio':
        initialMessage = chatbot.modo_conteudos?.inicio || `Olá! Bem-vindo ao ${chatbot.nome}. Como posso ajudá-lo?`;
        break;
      case 'ajuda':
        initialMessage = chatbot.modo_conteudos?.ajuda || 'Aqui estão algumas informações úteis. Como posso ajudá-lo?';
        break;
      case 'conversa':
        initialMessage = chatbot.modo_conteudos?.conversa || 'Olá! Estou aqui para ajudar. Como posso te apoiar hoje?';
        break;
      default:
        initialMessage = chatbot.modo_conteudos?.conversa || 'Olá! Estou aqui para ajudar. Como posso te apoiar hoje?';
    }

    setMessages([{
      id: Date.now().toString(),
      content: initialMessage,
      isBot: true,
      timestamp: new Date(),
      mode: activeMode
    }]);
  };

  const handleSendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: input.trim(),
      isBot: false,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    const messageToSend = input.trim();
    setInput('');
    setLoading(true);

    try {
      console.log('Sending message to chat-claude:', {
        chatbotId: chatbot.id,
        message: messageToSend,
        mode: activeMode,
        temperature: currentTemp,
        userId: user?.id
      });

      const response = await supabase.functions.invoke('chat-claude', {
        body: {
          chatbotId: chatbot.id,
          message: messageToSend,
          mode: activeMode,
          temperature: currentTemp,
          systemPrompt: chatbot.system_prompt,
          urlBase: chatbot.url_base,
          userId: user?.id || null,
          origin: 'app',
          sessionId: getChatSessionId(chatbot.id, 'app'),
          parentReferrer: document.referrer || '',
          pageUrl: window.location.href
        }
      });

      console.log('Response from chat-claude:', response);

      // Verificar se chatbot foi bloqueado por falta de BBs
      if (response.error) {
        const errorData = response.error;
        console.error('Supabase function error:', errorData);
        
        // Verificar se é erro 402 (Payment Required) - chatbot bloqueado
        if (errorData.context?.status === 402 || 
            (typeof errorData.message === 'string' && errorData.message.includes('chatbot_blocked'))) {
          setIsBlocked(true);
          setCurrentSaldo(0);
          
          const blockedMessage: Message = {
            id: Date.now().toString() + '_blocked',
            content: '⚠️ Saldo de BBs esgotado. Por favor, faça uma recarga para continuar a conversa.',
            isBot: true,
            timestamp: new Date(),
          };
          setMessages(prev => [...prev, blockedMessage]);
          
          toast({
            title: "Saldo Esgotado",
            description: "O chatbot foi bloqueado por falta de BBs. Faça uma recarga para continuar.",
            variant: "destructive",
          });
          return;
        }
        
        throw new Error(errorData.message || 'Erro na resposta do chatbot');
      }

      const botResponse: Message = {
        id: (Date.now() + 1).toString(),
        content: response.data?.response || 'Desculpe, não consegui processar sua mensagem.',
        isBot: true,
        timestamp: new Date(),
        mode: activeMode
      };

      setMessages(prev => [...prev, botResponse]);
      
      // Atualizar saldo localmente se retornado na resposta
      if (response.data?.saldo_restante !== undefined) {
        setCurrentSaldo(response.data.saldo_restante);
        if (response.data.saldo_restante <= 0) {
          setIsBlocked(true);
        }
      }

    } catch (error: any) {
      console.error('Error sending message:', error);
      
      // Verificar se erro contém informação de bloqueio
      if (error.message?.includes('chatbot_blocked') || error.message?.includes('Payment Required')) {
        setIsBlocked(true);
        setCurrentSaldo(0);
        
        const blockedMessage: Message = {
          id: Date.now().toString() + '_blocked',
          content: '⚠️ Saldo de BBs esgotado. Por favor, faça uma recarga para continuar a conversa.',
          isBot: true,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, blockedMessage]);
        return;
      }
      
      const errorMessage: Message = {
        id: Date.now().toString() + '_error',
        content: 'Erro ao processar mensagem. Verifique se a Claude API key está configurada.',
        isBot: true,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
      
      toast({
        title: "Erro",
        description: "Erro ao enviar mensagem. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const getAvailableModes = () => {
    const modesConfig = chatbot?.modos || { inicio: false, conversa: true, ajuda: false };
    const modes: Array<{ key: string; label: string; icon: any }> = [];
    if (modesConfig.inicio) modes.push({ key: 'inicio', label: 'Início', icon: Home });
    if (modesConfig.conversa) modes.push({ key: 'conversa', label: 'Conversa', icon: MessageCircle });
    if (modesConfig.ajuda) modes.push({ key: 'ajuda', label: 'Ajuda', icon: HelpCircle });
    return modes;
  };

  const getChatbotInitial = () => {
    return (chatbot?.nome?.charAt(0) || 'B').toUpperCase();
  };

  const handleModeChange = (mode: string) => {
    setActiveMode(mode);
    // Reinicializar conversa no novo modo
    setTimeout(() => initializeChat(), 100);
  };

  const availableModes = getAvailableModes();

  return (
    <Dialog open={isOpen && !!chatbot} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader className="border-b pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar className="w-10 h-10">
                <AvatarImage src={chatbotIconUrl} alt={chatbot?.nome} />
                <AvatarFallback className="bg-primary text-primary-foreground">
                  {getChatbotInitial()}
                </AvatarFallback>
              </Avatar>
              <div>
                <DialogTitle className="text-xl">{chatbot?.nome}</DialogTitle>
                <DialogDescription>
                  Modo: {activeMode.charAt(0).toUpperCase() + activeMode.slice(1)} | Temp: {currentTemp}
                </DialogDescription>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings className="w-4 h-4" />
            </Button>
          </div>
          
          {showSettings && (
            <div className="mt-4 p-4 bg-muted rounded-lg">
              <div className="space-y-2">
                <label className="text-sm font-medium">Temperatura: {currentTemp}</label>
                <Slider
                  value={[currentTemp]}
                  onValueChange={([value]) => setCurrentTemp(value)}
                  max={2}
                  min={0}
                  step={0.1}
                  className="w-full"
                />
              </div>
            </div>
          )}
        </DialogHeader>

        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${message.isBot ? 'justify-start' : 'justify-end'}`}
              >
                {message.isBot && (
                  <Avatar className="w-8 h-8 flex-shrink-0">
                    <AvatarImage src={chatbotIconUrl} alt={chatbot.nome} />
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                      {getChatbotInitial()}
                    </AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={`max-w-[80%] p-3 rounded-lg ${
                    message.isBot
                      ? 'bg-secondary text-secondary-foreground'
                      : 'bg-primary text-primary-foreground'
                  }`}
                >
                  {message.isBot ? (
                    <div 
                      className="text-sm prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0" 
                      dangerouslySetInnerHTML={{ __html: message.content }}
                    />
                  ) : (
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  )}
                  <span className="text-xs opacity-70 block mt-1">
                    {message.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex gap-3 justify-start">
                <Avatar className="w-8 h-8 flex-shrink-0">
                  <AvatarImage src={chatbotIconUrl} alt={chatbot.nome} />
                  <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                    {getChatbotInitial()}
                  </AvatarFallback>
                </Avatar>
                <div className="bg-secondary p-3 rounded-lg">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-current rounded-full animate-bounce" />
                    <div className="w-2 h-2 bg-current rounded-full animate-bounce delay-100" />
                    <div className="w-2 h-2 bg-current rounded-full animate-bounce delay-200" />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Blocked Alert */}
        {isBlocked && (
          <Alert variant="destructive" className="mb-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Saldo Esgotado</AlertTitle>
            <AlertDescription className="flex items-center justify-between">
              <span>O chatbot está bloqueado por falta de BBs.</span>
              {onRecharge && (
                <Button size="sm" variant="outline" onClick={onRecharge} className="ml-2 gap-1">
                  <Coins className="w-3 h-3" />
                  Recarregar
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Input Area */}
        <div className="border-t pt-4">
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={isBlocked ? "Chatbot bloqueado - Faça uma recarga" : "Digite sua mensagem..."}
              disabled={loading || isBlocked}
              className="flex-1"
            />
            <Button onClick={handleSendMessage} disabled={loading || !input.trim() || isBlocked}>
              <Send className="w-4 h-4" />
            </Button>
          </div>
          {currentSaldo > 0 && !isBlocked && (
            <p className="text-xs text-muted-foreground mt-1 text-right">
              Saldo: {currentSaldo.toLocaleString()} BBs
            </p>
          )}
        </div>

        {/* Mode Footer */}
        {availableModes.length > 1 && (
          <div className="border-t pt-3">
            <div className="flex gap-1 justify-center">
              {availableModes.map((mode) => {
                const Icon = mode.icon;
                return (
                  <Button
                    key={mode.key}
                    size="sm"
                    variant={activeMode === mode.key ? "default" : "ghost"}
                    onClick={() => handleModeChange(mode.key)}
                    className="gap-2 text-xs"
                  >
                    <Icon className="w-3 h-3" />
                    {mode.label}
                  </Button>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
