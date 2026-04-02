import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { Bot, Download, FileUp } from 'lucide-react';
import { exportChatbotsToCSV, downloadCSV, parseCSVFile, type ChatbotCSVData } from '@/utils/csvUtils';

interface ChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatbot?: any;
  onSave: () => void;
}

interface Category {
  id: string;
  name: string;
}

export default function ChatbotModal({ isOpen, onClose, chatbot, onSave }: ChatbotModalProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [categories] = useState<Category[]>([
    { id: '1', name: 'Documentação' },
    { id: '2', name: 'Suporte' },
    { id: '3', name: 'Vendas' },
    { id: '4', name: 'Marketing' }
  ]);
  
  const [formData, setFormData] = useState({
    name: '',
    category_id: '',
    newCategory: '',
    system_prompt: '',
    knowledge_base: '',
    avatar_url: '',
    modes: {
      inicio: true,
      conversa: true,
      ajuda: true
    },
    extend_mode: false,
    user_id: ''
  });

  useEffect(() => {
    if (isOpen) {
      if (chatbot) {
        setFormData({
          name: chatbot.name || '',
          category_id: chatbot.category_id || '',
          newCategory: '',
          system_prompt: chatbot.system_prompt || '',
          knowledge_base: chatbot.knowledge_base || '',
          avatar_url: chatbot.avatar_url || '/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png',
          modes: chatbot.modes || { inicio: true, conversa: true, ajuda: true },
          extend_mode: chatbot.extend_mode || false,
          user_id: chatbot.user_id || ''
        });
      } else {
        setFormData({
          name: '',
          category_id: '',
          newCategory: '',
          system_prompt: '',
          knowledge_base: '',
          avatar_url: '/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png',
          modes: { inicio: true, conversa: true, ajuda: true },
          extend_mode: false,
          user_id: ''
        });
      }
    }
  }, [isOpen, chatbot]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Simulate saving chatbot
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      toast({
        title: chatbot ? "Chatbot atualizado" : "Chatbot criado",
        description: chatbot ? "As alterações foram salvas com sucesso" : "O chatbot foi criado com sucesso",
      });

      onSave();
      onClose();
    } catch (error: any) {
      toast({
        title: "Erro",
        description: "Erro ao salvar chatbot",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="glass-card max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-brand">
            <Bot className="w-5 h-5" />
            {chatbot ? 'Editar Chatbot' : 'Criar Novo Chatbot'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-light-text">Nome do Chatbot *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Ex: BotLeva Docs"
                required
                className="bg-dark-surface border-dark-border"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="avatar" className="text-light-text">Avatar/Ícone</Label>
              <div className="flex items-center gap-2">
                <img 
                  src={formData.avatar_url} 
                  alt="Avatar" 
                  className="w-10 h-10 rounded-full bg-dark-surface"
                />
                <Input
                  id="avatar"
                  value={formData.avatar_url}
                  onChange={(e) => setFormData({ ...formData, avatar_url: e.target.value })}
                  placeholder="URL da imagem"
                  className="bg-dark-surface border-dark-border"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category" className="text-light-text">Categoria</Label>
              <Select value={formData.category_id} onValueChange={(value) => setFormData({ ...formData, category_id: value })}>
                <SelectTrigger className="bg-dark-surface border-dark-border">
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="newCategory" className="text-light-text">Nova Categoria</Label>
              <Input
                id="newCategory"
                value={formData.newCategory}
                onChange={(e) => setFormData({ ...formData, newCategory: e.target.value })}
                placeholder="Criar nova categoria"
                className="bg-dark-surface border-dark-border"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="user_id" className="text-light-text">Associar ao Usuário</Label>
            <Input
              id="user_id"
              value={formData.user_id}
              onChange={(e) => setFormData({ ...formData, user_id: e.target.value })}
              placeholder="Email do usuário (ex: dldimi64@gmail.com)"
              className="bg-dark-surface border-dark-border"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="system_prompt" className="text-light-text">System Prompt *</Label>
            <Textarea
              id="system_prompt"
              value={formData.system_prompt}
              onChange={(e) => setFormData({ ...formData, system_prompt: e.target.value })}
              placeholder="Você é um assistente especializado em..."
              required
              rows={4}
              className="bg-dark-surface border-dark-border"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="knowledge_base" className="text-light-text">Base de Conhecimento</Label>
            <Textarea
              id="knowledge_base"
              value={formData.knowledge_base}
              onChange={(e) => setFormData({ ...formData, knowledge_base: e.target.value })}
              placeholder="URL ou texto da base de conhecimento..."
              rows={4}
              className="bg-dark-surface border-dark-border"
            />
          </div>

          <div className="space-y-4">
            <Label className="text-light-text">Modos Habilitados</Label>
            <div className="grid grid-cols-3 gap-4">
              <div className="flex items-center space-x-2">
                <Switch
                  id="inicio"
                  checked={formData.modes.inicio}
                  onCheckedChange={(checked) => 
                    setFormData({ 
                      ...formData, 
                      modes: { ...formData.modes, inicio: checked } 
                    })
                  }
                />
                <Label htmlFor="inicio" className="text-medium-text">Início</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="conversa"
                  checked={formData.modes.conversa}
                  onCheckedChange={(checked) => 
                    setFormData({ 
                      ...formData, 
                      modes: { ...formData.modes, conversa: checked } 
                    })
                  }
                />
                <Label htmlFor="conversa" className="text-medium-text">Conversa</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="ajuda"
                  checked={formData.modes.ajuda}
                  onCheckedChange={(checked) => 
                    setFormData({ 
                      ...formData, 
                      modes: { ...formData.modes, ajuda: checked } 
                    })
                  }
                />
                <Label htmlFor="ajuda" className="text-medium-text">Ajuda</Label>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="extend_mode"
              checked={formData.extend_mode}
              onCheckedChange={(checked) => setFormData({ ...formData, extend_mode: checked })}
            />
            <Label htmlFor="extend_mode" className="text-medium-text">
              Estender (disponível para iframe)
            </Label>
          </div>

          <DialogFooter className="gap-2">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setLoading(true);
                  parseCSVFile(file).then((data) => {
                    if (data.length === 0) {
                      toast({ 
                        title: "Arquivo vazio", 
                        description: "Nenhum dado válido encontrado no arquivo CSV", 
                        variant: "destructive" 
                      });
                      return;
                    }
                    
                    const chatbotData = data[0];
                    setFormData(prev => ({
                      ...prev,
                      name: chatbotData.nome,
                      system_prompt: chatbotData.system_prompt,
                      knowledge_base: chatbotData.url_base,
                      modes: {
                        inicio: chatbotData.modo_inicio,
                        conversa: chatbotData.modo_conversa,
                        ajuda: chatbotData.modo_ajuda
                      },
                      extend_mode: chatbotData.iframe_extend_enabled
                    }));
                    
                    toast({ 
                      title: "Importação concluída", 
                      description: `Dados de "${chatbotData.nome}" importados com sucesso!` 
                    });
                  }).catch((error) => {
                    toast({ 
                      title: "Erro na importação", 
                      description: error.message || "Erro ao processar arquivo CSV", 
                      variant: "destructive" 
                    });
                  }).finally(() => {
                    setLoading(false);
                    // Limpar input para permitir reimportação do mesmo arquivo
                    if (csvInputRef.current) {
                      csvInputRef.current.value = '';
                    }
                  });
                }
              }}
              className="hidden"
            />
            
            <Button type="button" variant="outline" onClick={() => csvInputRef.current?.click()}>
              <FileUp className="w-4 h-4 mr-2" />
              Importar CSV
            </Button>
            
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const csvContent = exportChatbotsToCSV([{
                  nome: formData.name,
                  categoria: { nome: categories.find(c => c.id === formData.category_id)?.name || '' },
                  system_prompt: formData.system_prompt,
                  temperatura: 0.7,
                  url_base: formData.knowledge_base,
                  modos: formData.modes,
                  modo_conteudos: { inicio: '', ajuda: '', conversa: '' },
                  iframe_config: { allowedModes: ['conversa'], defaultMode: 'conversa', extendEnabled: formData.extend_mode },
                  response_format: { markdown: true, links: true }
                }]);
                downloadCSV(csvContent, `chatbot_${formData.name}_${new Date().toISOString().slice(0, 10)}.csv`);
                toast({ title: "Exportação concluída", description: "CSV exportado com sucesso!" });
              }}
            >
              <Download className="w-4 h-4 mr-2" />
              Exportar CSV
            </Button>
            
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="button-primary"
            >
              {loading ? 'Salvando...' : (chatbot ? 'Salvar Alterações' : 'Criar Chatbot')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}