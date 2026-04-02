import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Home, MessageCircle, HelpCircle, Wand2, Save, Eye } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

interface ChatbotModeEditorProps {
  modoConteudos: {
    inicio: string;
    ajuda: string;
    conversa: string;
  };
  onContentChange: (modo: string, content: string) => void;
  onGenerateContent: (modo: string, prompt: string) => void;
  chatbotName: string;
  systemPrompt: string;
}

export default function ChatbotModeEditor({
  modoConteudos,
  onContentChange,
  onGenerateContent,
  chatbotName,
  systemPrompt
}: ChatbotModeEditorProps) {
  const { toast } = useToast();
  const [generating, setGenerating] = useState<string | null>(null);
  const [prompts, setPrompts] = useState({
    inicio: '',
    ajuda: '',
    conversa: ''
  });

  const handleGenerate = async (modo: string) => {
    if (!prompts[modo as keyof typeof prompts].trim()) {
      toast({
        title: "Erro",
        description: "Digite as instruções para gerar o conteúdo",
        variant: "destructive",
      });
      return;
    }

    setGenerating(modo);
    try {
      await onGenerateContent(modo, prompts[modo as keyof typeof prompts]);
      setPrompts(prev => ({ ...prev, [modo]: '' }));
      toast({
        title: "Sucesso", 
        description: `Conteúdo do modo ${modo} gerado com sucesso`,
      });
    } catch (error) {
      toast({
        title: "Erro",
        description: "Erro ao gerar conteúdo. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2">Editor de Conteúdo dos Modos</h3>
        <p className="text-sm text-muted-foreground">
          Configure o conteúdo específico para cada modo do chatbot
        </p>
      </div>

      <Tabs defaultValue="inicio" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="inicio" className="gap-2">
            <Home className="w-4 h-4" />
            Modo Início
          </TabsTrigger>
          <TabsTrigger value="conversa" className="gap-2">
            <MessageCircle className="w-4 h-4" />
            Modo Conversa
          </TabsTrigger>
          <TabsTrigger value="ajuda" className="gap-2">
            <HelpCircle className="w-4 h-4" />
            Modo Ajuda
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inicio" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Home className="w-4 h-4" />
                Página Inicial
                <Badge variant="secondary">HTML + IA</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Instruções para IA gerar página inicial</Label>
                <Textarea
                  placeholder="Ex: Criar página inicial para chatbot de suporte técnico com seções sobre produtos, tutoriais e contato. Usar cores azul e branco, design moderno."
                  value={prompts.inicio}
                  onChange={(e) => setPrompts(prev => ({ ...prev, inicio: e.target.value }))}
                  rows={3}
                />
                <Button 
                  onClick={() => handleGenerate('inicio')}
                  disabled={generating === 'inicio'}
                  className="gap-2"
                >
                  <Wand2 className="w-4 h-4" />
                  {generating === 'inicio' ? 'Gerando...' : 'Gerar com IA'}
                </Button>
              </div>

              <div className="space-y-2">
                <Label>Conteúdo HTML (editável)</Label>
                <Textarea
                  value={modoConteudos.inicio}
                  onChange={(e) => onContentChange('inicio', e.target.value)}
                  placeholder="HTML responsivo será gerado aqui pela IA, mas você pode editar manualmente"
                  rows={8}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  HTML seguro e responsivo. A IA criará uma página bonita baseada nas suas instruções.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="conversa" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <MessageCircle className="w-4 h-4" />
                Mensagem de Boas-Vindas - Conversa
                <Badge variant="secondary">Obrigatório</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Instruções para IA criar mensagem de boas-vindas</Label>
                <Textarea
                  placeholder="Ex: Criar mensagem acolhedora e profissional para iniciar conversa com clientes. Mencionar os serviços disponíveis e como o bot pode ajudar."
                  value={prompts.conversa}
                  onChange={(e) => setPrompts(prev => ({ ...prev, conversa: e.target.value }))}
                  rows={3}
                />
                <Button 
                  onClick={() => handleGenerate('conversa')}
                  disabled={generating === 'conversa'}
                  className="gap-2"
                >
                  <Wand2 className="w-4 h-4" />
                  {generating === 'conversa' ? 'Gerando...' : 'Gerar com IA'}
                </Button>
              </div>

              <div className="space-y-2">
                <Label>Mensagem de Boas-Vindas (editável)</Label>
                <Textarea
                  value={modoConteudos.conversa}
                  onChange={(e) => onContentChange('conversa', e.target.value)}
                  placeholder="Digite a mensagem de boas-vindas que o chatbot exibirá ao iniciar uma conversa. Se vazio, será usado: 'Olá! Estou aqui para ajudar. Como posso te apoiar hoje?'"
                  rows={5}
                />
                <p className="text-xs text-muted-foreground">
                  Esta mensagem será sempre exibida como primeira resposta quando o usuário abrir o chatbot no modo conversa.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ajuda" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <HelpCircle className="w-4 h-4" />
                Central de Ajuda
                <Badge variant="secondary">Texto + IA</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Instruções para IA formatar ajuda</Label>
                <Textarea
                  placeholder="Ex: Organizar texto de ajuda em seções navegáveis sobre: instalação, configuração, resolução de problemas. Incluir links e formato amigável."
                  value={prompts.ajuda}
                  onChange={(e) => setPrompts(prev => ({ ...prev, ajuda: e.target.value }))}
                  rows={3}
                />
                <Button 
                  onClick={() => handleGenerate('ajuda')}
                  disabled={generating === 'ajuda'}
                  className="gap-2"
                >
                  <Wand2 className="w-4 h-4" />
                  {generating === 'ajuda' ? 'Gerando...' : 'Formatar com IA'}
                </Button>
              </div>

              <div className="space-y-2">
                <Label>Conteúdo de Ajuda (editável)</Label>
                <Textarea
                  value={modoConteudos.ajuda}
                  onChange={(e) => onContentChange('ajuda', e.target.value)}
                  placeholder="Cole aqui texto bruto ou URL. A IA formatará de forma navegável com seções, links e busca interna."
                  rows={8}
                />
                <p className="text-xs text-muted-foreground">
                  Aceita texto simples, URLs ou HTML. A IA criará navegação interna e busca inteligente.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-800">
        <div className="flex items-center gap-2 mb-2">
          <MessageCircle className="w-4 h-4 text-green-600" />
          <span className="text-sm font-medium text-green-700 dark:text-green-300">Mensagem de Boas-Vindas Configurada</span>
          <Badge variant="outline" className="text-green-600 border-green-300">Obrigatória</Badge>
        </div>
        <p className="text-xs text-green-600 dark:text-green-400">
          Todo chatbot deve ter uma mensagem de boas-vindas configurada. Use a aba "Modo Conversa" acima para personalizar a mensagem inicial que os usuários verão.
        </p>
      </div>
    </div>
  );
}