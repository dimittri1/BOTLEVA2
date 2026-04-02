import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { 
  MessageSquare, 
  Copy, 
  Edit, 
  BarChart3, 
  Bot,
  Eye
} from 'lucide-react';
import { buildPublicWidgetEmbedCode } from '@/utils/embed';

interface ChatbotCardProps {
  chatbot: {
    id: string;
    name: string;
    avatar_url?: string;
    category?: { name: string };
    status: 'active' | 'inactive';
    modes: {
      inicio: boolean;
      conversa: boolean;   
      ajuda: boolean;
    };
    extend_mode: boolean;
    user_id?: string;
  };
  onEdit: (chatbot: any) => void;
  onChat: (chatbot: any) => void;
  showLogs?: boolean;
}

export default function ChatbotCard({ chatbot, onEdit, onChat, showLogs = true }: ChatbotCardProps) {
  const { toast } = useToast();
  const [copying, setCopying] = useState(false);

  const handleCopyIframe = async () => {
    setCopying(true);
    try {
      const iframeCode = buildPublicWidgetEmbedCode(chatbot.id);
      
      await navigator.clipboard.writeText(iframeCode);
      toast({
        title: "Iframe copiado",
        description: "O código do iframe foi copiado para a área de transferência",
      });
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível copiar o iframe",
        variant: "destructive",
      });
    } finally {
      setCopying(false);
    }
  };

  const handleViewLogs = () => {
    toast({
      title: "Em desenvolvimento",
      description: "Funcionalidade de logs em breve",
    });
  };

  const activeModes = Object.entries(chatbot.modes)
    .filter(([_, active]) => active)
    .map(([mode, _]) => mode);

  return (
    <Card className="glass-card border-border/50 hover:border-green-primary/50 transition-all duration-300">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
          <div className="relative">
            <img 
              key={`chatbot-avatar-${chatbot.id}`}
              src={chatbot.avatar_url || '/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png'} 
              alt={chatbot.name}
              className="w-12 h-12 rounded-full bg-dark-surface object-cover"
            />
              <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full ${
                chatbot.status === 'active' ? 'bg-green-primary' : 'bg-gray-500'
              }`}></div>
            </div>
            <div>
              <CardTitle className="text-light-text text-lg">{chatbot.name}</CardTitle>
              <div className="flex items-center gap-2 mt-1">
                {chatbot.category && (
                  <Badge variant="secondary" className="text-xs">
                    {chatbot.category.name}
                  </Badge>
                )}
                <Badge 
                  variant={chatbot.status === 'active' ? 'default' : 'secondary'}
                  className={`text-xs ${
                    chatbot.status === 'active' ? 'bg-green-primary text-white' : ''
                  }`}
                >
                  {chatbot.status === 'active' ? 'Ativo' : 'Inativo'}
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Modos ativos */}
        <div className="space-y-2">
          <p className="text-sm text-medium-text">Modos habilitados:</p>
          <div className="flex flex-wrap gap-1">
            {activeModes.map((mode) => (
              <Badge key={mode} variant="outline" className="text-xs capitalize">
                {mode}
              </Badge>
            ))}
            {chatbot.extend_mode && (
              <Badge variant="outline" className="text-xs bg-yellow-accent/20 text-yellow-accent border-yellow-accent/30">
                Iframe
              </Badge>
            )}
          </div>
        </div>

        {/* Ações */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            onClick={() => onChat(chatbot)}
            size="sm"
            className="button-primary h-9"
          >
            <MessageSquare className="w-4 h-4 mr-1" />
            Conversar
          </Button>
          
          <Button
            onClick={handleCopyIframe}
            disabled={copying || !chatbot.extend_mode}
            size="sm"
            variant="outline"
            className="h-9"
          >
            <Copy className="w-4 h-4 mr-1" />
            {copying ? 'Copiando...' : 'Iframe'}
          </Button>
          
          <Button
            onClick={() => onEdit(chatbot)}
            size="sm"
            variant="outline"
            className="h-9"
          >
            <Edit className="w-4 h-4 mr-1" />
            Editar
          </Button>
          
          {showLogs && (
            <Button
              onClick={handleViewLogs}
              size="sm"
              variant="outline"
              className="h-9"
            >
              <BarChart3 className="w-4 h-4 mr-1" />
              Logs
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
