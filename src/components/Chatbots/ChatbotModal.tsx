import { useState, useEffect } from 'react';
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import ChatbotPreview from './ChatbotPreview';

interface ChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatbot?: any;
  categorias: Array<{ id: string; nome: string }>;
  onSave: (chatbotData: any) => void;
  isAdmin?: boolean;
}

interface Usuario {
  id: string;
  nome: string;
  email: string;
}

export default function ChatbotModal({
  isOpen,
  onClose,
  chatbot,
  categorias,
  onSave,
  isAdmin = false
}: ChatbotModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [searchUsuario, setSearchUsuario] = useState('');
  
  const [formData, setFormData] = useState({
    nome: '',
    icone_url: '',
    categoria_id: '',
    system_prompt: '',
    url_base: '',
    usuario_id: '',
    temperatura: 0.7,
    n8n_endpoint_url: '',
    modos: {
      inicio: true,
      conversa: true,
      ajuda: true
    },
    iframe_config: {
      allowedModes: ['conversa'],
      defaultMode: 'conversa',
      extendEnabled: false
    },
    response_format: {
      markdown: true,
      links: true
    },
    modo_conteudos: {
      inicio: '',
      ajuda: '',
      conversa: ''
    }
  });

  useEffect(() => {
    if (chatbot) {
      setFormData({
        nome: chatbot.nome || '',
        icone_url: chatbot.icone_url || '',
        categoria_id: chatbot.categoria_id || '',
        system_prompt: chatbot.system_prompt || '',
        url_base: chatbot.url_base || '',
        usuario_id: chatbot.usuario_id || '',
        temperatura: chatbot.temperatura || 0.7,
        n8n_endpoint_url: chatbot.n8n_endpoint_url || '',
        modos: {
          inicio: chatbot.modos?.inicio ?? true,
          conversa: chatbot.modos?.conversa ?? true,
          ajuda: chatbot.modos?.ajuda ?? true
        },
        iframe_config: {
          allowedModes: chatbot.iframe_config?.allowedModes || ['conversa'],
          defaultMode: chatbot.iframe_config?.defaultMode || 'conversa',
          extendEnabled: chatbot.iframe_config?.extendEnabled || false
        },
        response_format: {
          markdown: chatbot.response_format?.markdown ?? true,
          links: chatbot.response_format?.links ?? true
        },
        modo_conteudos: {
          inicio: chatbot.modo_conteudos?.inicio || '',
          ajuda: chatbot.modo_conteudos?.ajuda || '',
          conversa: chatbot.modo_conteudos?.conversa || ''
        }
      });
    } else {
      // Reset form for new chatbot
      setFormData({
        nome: '',
        icone_url: '',
        categoria_id: '',
        system_prompt: '',
        url_base: '',
        usuario_id: isAdmin ? '' : user?.id || '',
        temperatura: 0.7,
        n8n_endpoint_url: '',
        modos: {
          inicio: true,
          conversa: true,
          ajuda: true
        },
        iframe_config: {
          allowedModes: ['conversa'],
          defaultMode: 'conversa',
          extendEnabled: false
        },
        response_format: {
          markdown: true,
          links: true
        },
        modo_conteudos: {
          inicio: '',
          ajuda: '',
          conversa: ''
        }
      });
    }

    if (isAdmin) {
      fetchUsuarios();
    }
  }, [chatbot, isAdmin, user?.id]);

  const fetchUsuarios = async () => {
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, nome, email')
        .eq('ativo', true)
        .order('nome');

      if (error) throw error;
      setUsuarios(data || []);
    } catch (error) {
      console.error('Error fetching usuarios:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.nome.trim()) {
      toast({
        title: "Erro",
        description: "Nome do chatbot é obrigatório",
        variant: "destructive",
      });
      return;
    }

    if (!formData.system_prompt.trim()) {
      toast({
        title: "Erro",
        description: "System prompt é obrigatório",
        variant: "destructive",
      });
      return;
    }

    if (isAdmin && !formData.usuario_id) {
      toast({
        title: "Erro",
        description: "Selecione um usuário para associar o chatbot",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      // onSave já exibe toast de sucesso/erro, não precisamos duplicar aqui
      await onSave(formData);
    } catch (error) {
      console.error('[MODAL] Error saving chatbot:', error);
      // Se onSave não lançar erro mas houver problema, mostrar erro
      toast({
        title: "Erro",
        description: "Erro ao processar salvamento",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleModoChange = (modo: string, enabled: boolean) => {
    setFormData(prev => ({
      ...prev,
      modos: {
        ...prev.modos,
        [modo]: enabled
      }
    }));
  };

  const handleIframeConfigChange = (key: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      iframe_config: {
        ...prev.iframe_config,
        [key]: value
      }
    }));
  };

  const handleAllowedModesChange = (modo: string, allowed: boolean) => {
    const currentModes = formData.iframe_config.allowedModes;
    let newModes;
    
    if (allowed) {
      newModes = [...currentModes, modo];
    } else {
      newModes = currentModes.filter(m => m !== modo);
      // Se removeu o modo padrão, definir um novo
      if (formData.iframe_config.defaultMode === modo && newModes.length > 0) {
        handleIframeConfigChange('defaultMode', newModes[0]);
      }
    }
    
    handleIframeConfigChange('allowedModes', newModes);
  };

  const filteredUsuarios = usuarios.filter(u => 
    u.nome.toLowerCase().includes(searchUsuario.toLowerCase()) ||
    u.email.toLowerCase().includes(searchUsuario.toLowerCase())
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>
            {chatbot ? 'Editar Chatbot' : 'Novo Chatbot'}
          </DialogTitle>
          <DialogDescription>
            Configure seu chatbot com preview em tempo real
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 flex gap-6 overflow-hidden">
          {/* Formulário */}
          <div className="flex-1 overflow-y-auto pr-2">
            <form onSubmit={handleSubmit} className="space-y-6">
              <Tabs defaultValue="basic" className="w-full">
                <TabsList className="grid w-full grid-cols-5 gap-1">
                  <TabsTrigger value="basic">Básico</TabsTrigger>
                  <TabsTrigger value="modos">Modos</TabsTrigger>
                  <TabsTrigger value="config">Config</TabsTrigger>
                  <TabsTrigger value="integracao">n8n</TabsTrigger>
                  <TabsTrigger value="iframe">Iframe</TabsTrigger>
                </TabsList>

                <TabsContent value="basic" className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="nome">Nome *</Label>
                      <Input
                        id="nome"
                        value={formData.nome}
                        onChange={(e) => setFormData(prev => ({ ...prev, nome: e.target.value }))}
                        placeholder="Nome do chatbot"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="categoria">Categoria</Label>
                      <div className="flex gap-2">
                        <Select 
                          value={formData.categoria_id}
                          onValueChange={(value) => {
                            if (value === 'new') {
                              const nome = prompt('Digite o nome da nova categoria:');
                              if (nome?.trim()) {
                                // Criar nova categoria
                                supabase
                                  .from('categorias')
                                  .insert([{ nome: nome.trim() }])
                                  .select()
                                  .single()
                                  .then(({ data, error }) => {
                                    if (!error && data) {
                                      setFormData(prev => ({ ...prev, categoria_id: data.id }));
                                      toast({
                                        title: "Sucesso",
                                        description: "Categoria criada com sucesso",
                                      });
                                      // Atualizar lista de categorias (se possível via prop)
                                    } else {
                                      toast({
                                        title: "Erro",
                                        description: "Erro ao criar categoria",
                                        variant: "destructive",
                                      });
                                    }
                                  });
                              }
                            } else {
                              setFormData(prev => ({ ...prev, categoria_id: value }));
                            }
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione uma categoria" />
                          </SelectTrigger>
                          <SelectContent>
                            {categorias.map((categoria) => (
                              <SelectItem key={categoria.id} value={categoria.id}>
                                {categoria.nome}
                              </SelectItem>
                            ))}
                            <SelectItem value="new" className="text-primary font-medium">
                              + Nova Categoria
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="icone_url">URL do Ícone</Label>
                    <Input
                      id="icone_url"
                      value={formData.icone_url}
                      onChange={(e) => setFormData(prev => ({ ...prev, icone_url: e.target.value }))}
                      placeholder="URL da imagem do ícone"
                    />
                  </div>

                  {isAdmin && (
                    <div className="space-y-2">
                      <Label htmlFor="usuario">Associar ao Usuário *</Label>
                      <Select 
                        value={formData.usuario_id}
                        onValueChange={(value) => setFormData(prev => ({ ...prev, usuario_id: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione um usuário" />
                        </SelectTrigger>
                        <SelectContent>
                          {filteredUsuarios.map((usuario) => (
                            <SelectItem key={usuario.id} value={usuario.id}>
                              {usuario.nome} ({usuario.email})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="system_prompt">System Prompt *</Label>
                    <Textarea
                      id="system_prompt"
                      value={formData.system_prompt}
                      onChange={(e) => setFormData(prev => ({ ...prev, system_prompt: e.target.value }))}
                      placeholder="Instruções para o comportamento do chatbot"
                      rows={4}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="url_base">URL Base de Conhecimento</Label>
                    <Input
                      id="url_base"
                      value={formData.url_base}
                      onChange={(e) => setFormData(prev => ({ ...prev, url_base: e.target.value }))}
                      placeholder="URL para buscar contexto adicional"
                    />
                  </div>
                </TabsContent>

                <TabsContent value="modos" className="space-y-4">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="modo-inicio">Modo Início</Label>
                        <p className="text-sm text-muted-foreground">Mensagem de boas-vindas</p>
                      </div>
                      <Switch
                        id="modo-inicio"
                        checked={formData.modos.inicio}
                        onCheckedChange={(checked) => handleModoChange('inicio', checked)}
                      />
                    </div>
                    
                    {formData.modos.inicio && (
                      <Textarea
                        value={formData.modo_conteudos.inicio}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          modo_conteudos: { ...prev.modo_conteudos, inicio: e.target.value }
                        }))}
                        placeholder="Mensagem de boas-vindas ou URL"
                        rows={3}
                      />
                    )}

                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="modo-conversa">Modo Conversa</Label>
                        <p className="text-sm text-muted-foreground">Chat interativo</p>
                      </div>
                      <Switch
                        id="modo-conversa"
                        checked={formData.modos.conversa}
                        onCheckedChange={(checked) => handleModoChange('conversa', checked)}
                      />
                    </div>

                    {formData.modos.conversa && (
                      <Textarea
                        value={formData.modo_conteudos.conversa}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          modo_conteudos: { ...prev.modo_conteudos, conversa: e.target.value }
                        }))}
                        placeholder="Mensagem de boas-vindas para o modo conversa. Se vazio, será usado: 'Olá! Estou aqui para ajudar. Como posso te apoiar hoje?'"
                        rows={3}
                      />
                    )}

                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="modo-ajuda">Modo Ajuda</Label>
                        <p className="text-sm text-muted-foreground">Informações de ajuda</p>
                      </div>
                      <Switch
                        id="modo-ajuda"
                        checked={formData.modos.ajuda}
                        onCheckedChange={(checked) => handleModoChange('ajuda', checked)}
                      />
                    </div>

                    {formData.modos.ajuda && (
                      <Textarea
                        value={formData.modo_conteudos.ajuda}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          modo_conteudos: { ...prev.modo_conteudos, ajuda: e.target.value }
                        }))}
                        placeholder="Conteúdo de ajuda ou URL"
                        rows={3}
                      />
                    )}
                  </div>
                </TabsContent>

        <TabsContent value="config" className="space-y-4">
          <div className="space-y-4">
            <div>
              <Label htmlFor="temperature">Temperatura</Label>
              <Input
                id="temperature"
                type="number"
                min="0"
                max="1"
                step="0.1"
                value={formData.temperatura}
                onChange={(e) => setFormData({ ...formData, temperatura: parseFloat(e.target.value) })}
              />
            </div>

            <div className="space-y-2">
              <Label>Formato de Resposta</Label>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={formData.response_format?.markdown ?? true}
                  onCheckedChange={(checked) => setFormData({
                    ...formData,
                    response_format: { ...formData.response_format, markdown: checked }
                  })}
                />
                <Label>Markdown</Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={formData.response_format?.links ?? true}
                  onCheckedChange={(checked) => setFormData({
                    ...formData,
                    response_format: { ...formData.response_format, links: checked }
                  })}
                />
                <Label>Links</Label>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="integracao" className="space-y-4">
          <div className="space-y-4">
            <div className="rounded-lg border p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">Integração com n8n</h3>
                  <p className="text-sm text-muted-foreground">
                    Configure um endpoint n8n para processar as mensagens do chatbot
                  </p>
                </div>
                {formData.n8n_endpoint_url ? (
                  <Badge variant="default" className="gap-1">
                    🔗 Endpoint Ativo
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1">
                    🔐 API Padrão
                  </Badge>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="n8n_endpoint">URL do Endpoint n8n</Label>
                <div className="flex gap-2">
                  <Input
                    id="n8n_endpoint"
                    type="url"
                    placeholder="https://seu-endpoint.n8n.cloud/webhook/..."
                    value={formData.n8n_endpoint_url || ''}
                    onChange={(e) => setFormData({ ...formData, n8n_endpoint_url: e.target.value })}
                  />
                  {formData.n8n_endpoint_url && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      onClick={() => setFormData({ ...formData, n8n_endpoint_url: null })}
                      title="Remover endpoint"
                    >
                      ✕
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {formData.n8n_endpoint_url 
                    ? "✓ Todas as mensagens serão enviadas para este endpoint. Em caso de falha, o sistema usará automaticamente a API padrão Claude."
                    : "ℹ️ Sem endpoint configurado, o chatbot usa a API padrão Claude."}
                </p>
              </div>

              {formData.n8n_endpoint_url && (
                <div className="rounded-md bg-muted p-3 text-sm">
                  <p className="font-medium mb-2">Comportamento do Sistema:</p>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>✓ Chamadas enviadas via POST para o endpoint configurado</li>
                    <li>✓ Timeout automático em 30 segundos</li>
                    <li>✓ Fallback inteligente para API Claude em caso de erro</li>
                    <li>✓ Logs detalhados de todas as interações</li>
                    <li>✓ Funciona em iframe, incorporação e testes</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="iframe" className="space-y-4">
                  <div className="space-y-4">
                    <div>
                      <Label className="text-base font-medium">Modos Permitidos no Iframe</Label>
                      <p className="text-sm text-muted-foreground mb-3">Selecione quais modos estarão disponíveis no embed</p>
                      
                      <div className="space-y-2">
                        {[
                          { key: 'inicio', label: 'Início' },
                          { key: 'conversa', label: 'Conversa' },
                          { key: 'ajuda', label: 'Ajuda' }
                        ].map(({ key, label }) => (
                          <div key={key} className="flex items-center justify-between">
                            <Label>{label}</Label>
                            <Switch
                              checked={formData.iframe_config.allowedModes.includes(key)}
                              onCheckedChange={(checked) => handleAllowedModesChange(key, checked)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Modo Padrão</Label>
                      <Select 
                        value={formData.iframe_config.defaultMode}
                        onValueChange={(value) => handleIframeConfigChange('defaultMode', value)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {formData.iframe_config.allowedModes.map((modo) => (
                            <SelectItem key={modo} value={modo}>
                              {modo.charAt(0).toUpperCase() + modo.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Modo Estender</Label>
                        <p className="text-sm text-muted-foreground">Permitir expandir o chat</p>
                      </div>
                      <Switch
                        checked={formData.iframe_config.extendEnabled}
                        onCheckedChange={(checked) => handleIframeConfigChange('extendEnabled', checked)}
                      />
                    </div>
                  </div>
                </TabsContent>
              </Tabs>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Salvando...' : (chatbot ? 'Atualizar' : 'Criar')}
                </Button>
              </div>
            </form>
          </div>

          {/* Preview */}
          <div className="w-80 border-l pl-6">
            <ChatbotPreview 
              key={`${chatbot?.id || 'new'}-${Date.now()}`}
              chatbot={{
                id: chatbot?.id || 'preview',
                nome: formData.nome || 'Chatbot sem nome',
                icone_url: formData.icone_url,
                modos: formData.modos,
                modo_conteudos: formData.modo_conteudos,
                system_prompt: formData.system_prompt,
                temperatura: formData.temperatura,
                url_base: formData.url_base,
                iframe_config: formData.iframe_config,
                response_format: formData.response_format
              }} 
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}