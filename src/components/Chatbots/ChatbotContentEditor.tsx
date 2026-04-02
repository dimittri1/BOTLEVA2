import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Info, Sparkles, Tag, Plus, X, Lightbulb } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

interface AboutConfig {
  description: string;
  subtitle: string;
  specialties: string[];
  functionalities: string[];
}

interface ChatbotContentEditorProps {
  aboutConfig: AboutConfig;
  suggestions: string[];
  onAboutChange: (aboutConfig: AboutConfig) => void;
  onSuggestionsChange: (suggestions: string[]) => void;
  chatbotName: string;
  systemPrompt: string;
}

export default function ChatbotContentEditor({
  aboutConfig,
  suggestions,
  onAboutChange,
  onSuggestionsChange,
  chatbotName,
  systemPrompt
}: ChatbotContentEditorProps) {
  const { toast } = useToast();
  const [newSpecialty, setNewSpecialty] = useState('');
  const [newFunctionality, setNewFunctionality] = useState('');
  const [newSuggestion, setNewSuggestion] = useState('');

  // Adicionar especialidade
  const addSpecialty = () => {
    if (!newSpecialty.trim()) return;
    if (aboutConfig.specialties.length >= 6) {
      toast({
        title: "Limite atingido",
        description: "Máximo de 6 especialidades permitidas",
        variant: "destructive",
      });
      return;
    }
    onAboutChange({
      ...aboutConfig,
      specialties: [...aboutConfig.specialties, newSpecialty.trim()]
    });
    setNewSpecialty('');
  };

  // Remover especialidade
  const removeSpecialty = (index: number) => {
    onAboutChange({
      ...aboutConfig,
      specialties: aboutConfig.specialties.filter((_, i) => i !== index)
    });
  };

  // Adicionar funcionalidade
  const addFunctionality = () => {
    if (!newFunctionality.trim()) return;
    if (aboutConfig.functionalities.length >= 8) {
      toast({
        title: "Limite atingido",
        description: "Máximo de 8 funcionalidades permitidas",
        variant: "destructive",
      });
      return;
    }
    onAboutChange({
      ...aboutConfig,
      functionalities: [...aboutConfig.functionalities, newFunctionality.trim()]
    });
    setNewFunctionality('');
  };

  // Remover funcionalidade
  const removeFunctionality = (index: number) => {
    onAboutChange({
      ...aboutConfig,
      functionalities: aboutConfig.functionalities.filter((_, i) => i !== index)
    });
  };

  // Adicionar sugestão
  const addSuggestion = () => {
    if (!newSuggestion.trim()) return;
    if (suggestions.length >= 5) {
      toast({
        title: "Limite atingido",
        description: "Máximo de 5 sugestões permitidas",
        variant: "destructive",
      });
      return;
    }
    onSuggestionsChange([...suggestions, newSuggestion.trim()]);
    setNewSuggestion('');
  };

  // Remover sugestão
  const removeSuggestion = (index: number) => {
    onSuggestionsChange(suggestions.filter((_, i) => i !== index));
  };

  // Gerar sugestões automaticamente baseado no system_prompt
  const generateSuggestionsFromPrompt = () => {
    const keywords = systemPrompt.toLowerCase();
    const autoSuggestions: string[] = [];

    if (keywords.includes('suporte') || keywords.includes('ajuda') || keywords.includes('problema')) {
      autoSuggestions.push('Preciso de suporte');
    }
    if (keywords.includes('venda') || keywords.includes('compra') || keywords.includes('produto') || keywords.includes('preço')) {
      autoSuggestions.push('Quero saber sobre produtos');
    }
    if (keywords.includes('agenda') || keywords.includes('horário') || keywords.includes('marcar')) {
      autoSuggestions.push('Agendar atendimento');
    }
    if (keywords.includes('pedido') || keywords.includes('entrega') || keywords.includes('status')) {
      autoSuggestions.push('Verificar status');
    }
    if (keywords.includes('dúvida') || keywords.includes('informação') || keywords.includes('pergunta')) {
      autoSuggestions.push('Tenho uma dúvida');
    }

    // Se não encontrar nada, adicionar sugestões genéricas
    if (autoSuggestions.length === 0) {
      autoSuggestions.push('Como posso começar?');
      autoSuggestions.push('O que você pode fazer?');
    }

    onSuggestionsChange(autoSuggestions.slice(0, 3));
    toast({
      title: "Sugestões geradas",
      description: `${autoSuggestions.slice(0, 3).length} sugestões criadas baseadas no system prompt`,
    });
  };

  // Gerar especialidades automaticamente baseado no system_prompt
  const generateSpecialtiesFromPrompt = () => {
    const keywords = systemPrompt.toLowerCase();
    const autoSpecialties: string[] = [];

    if (keywords.includes('suporte') || keywords.includes('técnico')) {
      autoSpecialties.push('Suporte Técnico');
    }
    if (keywords.includes('venda') || keywords.includes('comercial')) {
      autoSpecialties.push('Vendas');
    }
    if (keywords.includes('agenda') || keywords.includes('marcar') || keywords.includes('reserva')) {
      autoSpecialties.push('Agendamentos');
    }
    if (keywords.includes('pedido') || keywords.includes('compra') || keywords.includes('entrega')) {
      autoSpecialties.push('Pedidos e Compras');
    }
    if (keywords.includes('atendimento') || keywords.includes('cliente')) {
      autoSpecialties.push('Atendimento ao Cliente');
    }
    if (keywords.includes('informação') || keywords.includes('consulta')) {
      autoSpecialties.push('Consultas');
    }

    onAboutChange({
      ...aboutConfig,
      specialties: autoSpecialties.slice(0, 4)
    });
    toast({
      title: "Especialidades geradas",
      description: `${autoSpecialties.slice(0, 4).length} especialidades criadas baseadas no system prompt`,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
          <Info className="w-5 h-5 text-primary" />
          Informações do Chatbot
        </h3>
        <p className="text-sm text-muted-foreground">
          Configure as informações que aparecem na tela "Sobre" e as sugestões rápidas
        </p>
      </div>

      {/* Seção Sobre */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Info className="w-4 h-4" />
            Sobre o Chatbot
            <Badge variant="secondary">Visível para usuários</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Subtítulo/Cargo */}
          <div className="space-y-2">
            <Label>Subtítulo / Cargo</Label>
            <Input
              value={aboutConfig.subtitle}
              onChange={(e) => onAboutChange({ ...aboutConfig, subtitle: e.target.value })}
              placeholder="Ex: Assistente Virtual, Suporte Técnico, Consultor de Vendas"
            />
            <p className="text-xs text-muted-foreground">
              Aparece como badge abaixo do nome do chatbot
            </p>
          </div>

          {/* Descrição */}
          <div className="space-y-2">
            <Label>Descrição "O que posso fazer"</Label>
            <Textarea
              value={aboutConfig.description}
              onChange={(e) => onAboutChange({ ...aboutConfig, description: e.target.value })}
              placeholder="Descreva o que o chatbot faz e como pode ajudar os usuários. Ex: Sou o assistente virtual da empresa X, especializado em..."
              rows={4}
            />
            <p className="text-xs text-muted-foreground">
              Texto amigável que explica para o usuário o que o chatbot faz
            </p>
          </div>

          {/* Especialidades */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                <Tag className="w-4 h-4" />
                Especialidades
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={generateSpecialtiesFromPrompt}
                className="text-xs gap-1"
              >
                <Sparkles className="w-3 h-3" />
                Gerar do Prompt
              </Button>
            </div>
            
            <div className="flex flex-wrap gap-2">
              {aboutConfig.specialties.map((specialty, index) => (
                <Badge 
                  key={index} 
                  variant="outline" 
                  className="gap-1 py-1 px-3"
                >
                  {specialty}
                  <button
                    type="button"
                    onClick={() => removeSpecialty(index)}
                    className="ml-1 hover:text-destructive"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
            
            <div className="flex gap-2">
              <Input
                value={newSpecialty}
                onChange={(e) => setNewSpecialty(e.target.value)}
                placeholder="Nova especialidade (ex: Suporte Técnico)"
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSpecialty())}
                className="flex-1"
              />
              <Button type="button" onClick={addSpecialty} size="icon" variant="outline">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Máximo 6 especialidades. Aparecem como badges na tela Sobre.
            </p>
          </div>

          {/* Funcionalidades */}
          <div className="space-y-3">
            <Label className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4" />
              Funcionalidades
            </Label>
            
            <div className="flex flex-wrap gap-2">
              {aboutConfig.functionalities.map((func, index) => (
                <Badge 
                  key={index} 
                  variant="secondary" 
                  className="gap-1 py-1 px-3"
                >
                  {func}
                  <button
                    type="button"
                    onClick={() => removeFunctionality(index)}
                    className="ml-1 hover:text-destructive"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
            
            <div className="flex gap-2">
              <Input
                value={newFunctionality}
                onChange={(e) => setNewFunctionality(e.target.value)}
                placeholder="Nova funcionalidade (ex: Responder dúvidas frequentes)"
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addFunctionality())}
                className="flex-1"
              />
              <Button type="button" onClick={addFunctionality} size="icon" variant="outline">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Máximo 8 funcionalidades. Lista o que o chatbot pode fazer.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Seção Sugestões */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            Sugestões Rápidas
            <Badge variant="secondary">Botões interativos</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Botões que aparecem para o usuário iniciar a conversa rapidamente
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={generateSuggestionsFromPrompt}
              className="text-xs gap-1"
            >
              <Sparkles className="w-3 h-3" />
              Gerar Automático
            </Button>
          </div>

          <div className="space-y-2">
            {suggestions.map((suggestion, index) => (
              <div key={index} className="flex items-center gap-2">
                <div className="flex-1 border rounded-lg px-3 py-2 bg-muted/50">
                  {suggestion}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeSuggestion(index)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <Input
              value={newSuggestion}
              onChange={(e) => setNewSuggestion(e.target.value)}
              placeholder="Nova sugestão (ex: Preciso de suporte)"
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSuggestion())}
              className="flex-1"
            />
            <Button type="button" onClick={addSuggestion} size="icon" variant="outline">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Máximo 5 sugestões. Quando clicadas, enviam a mensagem automaticamente.
          </p>

          {/* Preview das sugestões */}
          {suggestions.length > 0 && (
            <div className="border rounded-lg p-4 bg-muted/30">
              <Label className="text-xs text-muted-foreground mb-2 block">Preview das Sugestões</Label>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    type="button"
                    className="px-3 py-2 border rounded-lg text-sm hover:bg-muted transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dicas */}
      <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
        <div className="flex items-center gap-2 mb-2">
          <Info className="w-4 h-4 text-blue-600" />
          <span className="text-sm font-medium text-blue-700 dark:text-blue-300">Dicas</span>
        </div>
        <ul className="text-xs text-blue-600 dark:text-blue-400 space-y-1 list-disc list-inside">
          <li>Use o botão "Gerar do Prompt" para criar especialidades automaticamente</li>
          <li>Sugestões curtas e diretas funcionam melhor (máximo 30 caracteres)</li>
          <li>Se deixar em branco, o sistema gerará informações automaticamente do system prompt</li>
        </ul>
      </div>
    </div>
  );
}
