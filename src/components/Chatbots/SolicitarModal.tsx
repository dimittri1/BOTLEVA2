import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Loader2, 
  CreditCard, 
  Bot, 
  Settings, 
  HelpCircle,
  ChevronRight,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';

interface SolicitarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  chatbotId?: string;
  chatbotNome?: string;
}

type SolicitationType = 'recarga' | 'novo_chatbot' | 'editar_chatbot' | 'reportar_erro' | 'outro' | null;

interface UserChatbot {
  id: string;
  nome: string;
}

const solicitations = [
  {
    type: 'novo_chatbot' as const,
    icon: Bot,
    title: 'Criar Novo Chatbot',
    description: 'Solicitar a criação de um novo chatbot personalizado',
    color: 'text-primary'
  },
  {
    type: 'editar_chatbot' as const,
    icon: Settings,
    title: 'Atualizar Chatbot Existente',
    description: 'Solicitar alterações em um chatbot já criado',
    color: 'text-primary'
  },
  {
    type: 'reportar_erro' as const,
    icon: AlertTriangle,
    title: 'Reportar Erro ou Falha',
    description: 'Informar sobre problemas em um chatbot',
    color: 'text-destructive'
  },
  {
    type: 'recarga' as const,
    icon: CreditCard,
    title: 'Pedir Código de Recarga',
    description: 'Solicitar um novo código para recarregar BBs',
    color: 'text-primary'
  },
  {
    type: 'outro' as const,
    icon: HelpCircle,
    title: 'Outro Assunto',
    description: 'Solicitar ajuda ou informações sobre outros temas',
    color: 'text-muted-foreground'
  }
];

export default function SolicitarModal({ 
  isOpen, 
  onClose,
  onSuccess,
  chatbotId, 
  chatbotNome 
}: SolicitarModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [selectedType, setSelectedType] = useState<SolicitationType>(null);
  const [userChatbots, setUserChatbots] = useState<UserChatbot[]>([]);
  
  const [formData, setFormData] = useState({
    nome_chatbot: '',
    area_atuacao: '',
    descricao_funcional: '',
    estilo_visual: '',
    preferencias_comportamento: '',
    chatbot_id: chatbotId || '',
    descricao_erro: '',
    urgencia: 'normal'
  });

  useEffect(() => {
    if (isOpen && user) {
      fetchUserChatbots();
      if (chatbotId) {
        setFormData(prev => ({ ...prev, chatbot_id: chatbotId }));
      }
    }
  }, [isOpen, user, chatbotId]);

  const fetchUserChatbots = async () => {
    if (!user) return;
    
    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      
      // CORREÇÃO: Buscar APENAS chatbots do usuário OU com permissão explícita
      // Não usar query genérica que pode retornar todos via RLS pública
      
      // 1. Chatbots onde o usuário é dono
      const { data: ownChatbots } = await supabase
        .from('chatbots')
        .select('id, nome')
        .eq('usuario_id', user.id)
        .order('nome');
      
      // 2. Chatbots onde o usuário tem permissão via tabela de permissões
      const { data: permissionChatbots } = await supabase
        .from('chatbot_permissoes')
        .select(`
          chatbot:chatbots!chatbot_permissoes_chatbot_id_fkey (
            id,
            nome
          )
        `)
        .eq('usuario_id', user.id);
      
      // Combinar e remover duplicatas
      const ownList = (ownChatbots || []).map(c => ({ id: c.id, nome: c.nome }));
      const permList = (permissionChatbots || [])
        .filter(p => p.chatbot)
        .map(p => ({ id: (p.chatbot as any).id, nome: (p.chatbot as any).nome }));
      
      // Remover duplicatas usando Set de IDs
      const uniqueIds = new Set<string>();
      const combined: UserChatbot[] = [];
      
      [...ownList, ...permList].forEach(cb => {
        if (!uniqueIds.has(cb.id)) {
          uniqueIds.add(cb.id);
          combined.push(cb);
        }
      });
      
      // Ordenar por nome
      combined.sort((a, b) => a.nome.localeCompare(b.nome));
      
      console.log('[SolicitarModal] Chatbots do usuário carregados:', combined.length);
      setUserChatbots(combined);
    } catch (error) {
      console.error('Erro ao buscar chatbots do usuário:', error);
      setUserChatbots([]);
    }
  };

  const handleSelectType = (type: SolicitationType) => {
    setSelectedType(type);
    setFormData(prev => ({
      ...prev,
      nome_chatbot: type === 'novo_chatbot' ? '' : (chatbotNome || ''),
      chatbot_id: chatbotId || ''
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedType) return;

    setLoading(true);
    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      // Preparar dados base
      const baseData = {
        usuario_id: user.id,
        tipo_solicitacao: selectedType,
        status: 'pendente',
        urgencia: formData.urgencia
      };

      let insertData: any = { ...baseData };

      switch (selectedType) {
        case 'novo_chatbot':
          insertData = {
            ...insertData,
            nome_chatbot: formData.nome_chatbot,
            area_atuacao: formData.area_atuacao,
            descricao_funcional: formData.descricao_funcional,
            estilo_visual: formData.estilo_visual || null,
            preferencias_comportamento: formData.preferencias_comportamento || null
          };
          break;
          
        case 'editar_chatbot':
          insertData = {
            ...insertData,
            nome_chatbot: userChatbots.find(c => c.id === formData.chatbot_id)?.nome || formData.nome_chatbot,
            chatbot_id: formData.chatbot_id || null,
            area_atuacao: 'Edição',
            descricao_funcional: formData.descricao_funcional
          };
          break;
          
        case 'reportar_erro':
          insertData = {
            ...insertData,
            nome_chatbot: userChatbots.find(c => c.id === formData.chatbot_id)?.nome || 'Erro reportado',
            chatbot_id: formData.chatbot_id || null,
            area_atuacao: 'Suporte',
            descricao_funcional: formData.descricao_erro,
            descricao_erro: formData.descricao_erro
          };
          break;
          
        case 'recarga':
          insertData = {
            ...insertData,
            nome_chatbot: userChatbots.find(c => c.id === formData.chatbot_id)?.nome || 'Recarga solicitada',
            chatbot_id: formData.chatbot_id || null,
            area_atuacao: 'Recarga',
            descricao_funcional: formData.descricao_funcional
          };
          break;
          
        case 'outro':
          insertData = {
            ...insertData,
            nome_chatbot: formData.nome_chatbot || 'Outro assunto',
            area_atuacao: 'Outro',
            descricao_funcional: formData.descricao_funcional
          };
          break;
      }

      const { error } = await supabase
        .from('solicitacoes_chatbot')
        .insert([insertData]);

      if (error) throw error;

      setSubmitted(true);
      onSuccess?.();
      
      toast({
        title: "Solicitação enviada!",
        description: "Seu pedido foi registrado e será analisado pelo administrador.",
      });

    } catch (error: any) {
      console.error('Erro ao enviar solicitação:', error);
      toast({
        title: "Erro",
        description: error.message || "Não foi possível enviar a solicitação.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    setSelectedType(null);
    setFormData({
      nome_chatbot: '',
      area_atuacao: '',
      descricao_funcional: '',
      estilo_visual: '',
      preferencias_comportamento: '',
      chatbot_id: chatbotId || '',
      descricao_erro: '',
      urgencia: 'normal'
    });
  };

  const handleClose = () => {
    setSelectedType(null);
    setSubmitted(false);
    setFormData({
      nome_chatbot: '',
      area_atuacao: '',
      descricao_funcional: '',
      estilo_visual: '',
      preferencias_comportamento: '',
      chatbot_id: chatbotId || '',
      descricao_erro: '',
      urgencia: 'normal'
    });
    onClose();
  };

  const renderSuccessState = () => (
    <div className="text-center py-8">
      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
        <CheckCircle2 className="w-8 h-8 text-primary" />
      </div>
      <h3 className="text-lg font-semibold mb-2">Solicitação Enviada!</h3>
      <p className="text-muted-foreground text-sm mb-6">
        Seu pedido foi registrado com sucesso e está com status <strong className="text-primary">Pendente</strong>.
        <br />
        Acompanhe o andamento em "Minhas Solicitações".
      </p>
      <Button onClick={handleClose}>Fechar</Button>
    </div>
  );

  const renderForm = () => {
    const selectedSol = solicitations.find(s => s.type === selectedType);
    const Icon = selectedSol?.icon || HelpCircle;

    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
          <div className={`p-2 rounded-lg bg-background ${selectedSol?.color}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-medium text-sm">{selectedSol?.title}</h4>
            <p className="text-xs text-muted-foreground">{selectedSol?.description}</p>
          </div>
        </div>

        {/* Campos específicos para cada tipo */}
        {selectedType === 'novo_chatbot' && (
          <>
            <div className="space-y-2">
              <Label htmlFor="nome_chatbot">Nome do Chatbot *</Label>
              <Input
                id="nome_chatbot"
                value={formData.nome_chatbot}
                onChange={(e) => setFormData(prev => ({ ...prev, nome_chatbot: e.target.value }))}
                placeholder="Ex: Assistente de Vendas"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="area_atuacao">Área de Atuação *</Label>
              <Input
                id="area_atuacao"
                value={formData.area_atuacao}
                onChange={(e) => setFormData(prev => ({ ...prev, area_atuacao: e.target.value }))}
                placeholder="Ex: Atendimento ao cliente, Vendas, Suporte técnico"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="descricao_funcional">Descrição Funcional *</Label>
              <Textarea
                id="descricao_funcional"
                value={formData.descricao_funcional}
                onChange={(e) => setFormData(prev => ({ ...prev, descricao_funcional: e.target.value }))}
                placeholder="Descreva o que o chatbot deve fazer, suas funções principais, comportamento esperado..."
                rows={3}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="estilo_visual">Estilo Visual Desejado</Label>
              <Input
                id="estilo_visual"
                value={formData.estilo_visual}
                onChange={(e) => setFormData(prev => ({ ...prev, estilo_visual: e.target.value }))}
                placeholder="Ex: Cores da marca, tom formal, visual moderno..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="preferencias_comportamento">Preferências de Comportamento</Label>
              <Textarea
                id="preferencias_comportamento"
                value={formData.preferencias_comportamento}
                onChange={(e) => setFormData(prev => ({ ...prev, preferencias_comportamento: e.target.value }))}
                placeholder="Ex: Responder de forma amigável, usar emojis, ser objetivo..."
                rows={2}
              />
            </div>
          </>
        )}

        {(selectedType === 'editar_chatbot' || selectedType === 'reportar_erro' || selectedType === 'recarga') && (
          <div className="space-y-2">
            <Label htmlFor="chatbot_id">Selecionar Chatbot *</Label>
            <Select
              value={formData.chatbot_id}
              onValueChange={(value) => setFormData(prev => ({ ...prev, chatbot_id: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Escolha um chatbot" />
              </SelectTrigger>
              <SelectContent>
                {userChatbots.map((cb) => (
                  <SelectItem key={cb.id} value={cb.id}>
                    {cb.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {selectedType === 'editar_chatbot' && (
          <div className="space-y-2">
            <Label htmlFor="descricao_funcional">O que deseja alterar? *</Label>
            <Textarea
              id="descricao_funcional"
              value={formData.descricao_funcional}
              onChange={(e) => setFormData(prev => ({ ...prev, descricao_funcional: e.target.value }))}
              placeholder="Descreva as alterações desejadas (função, estilo, comportamento, etc.)..."
              rows={4}
              required
            />
          </div>
        )}

        {selectedType === 'reportar_erro' && (
          <div className="space-y-2">
            <Label htmlFor="descricao_erro">Descreva o Erro *</Label>
            <Textarea
              id="descricao_erro"
              value={formData.descricao_erro}
              onChange={(e) => setFormData(prev => ({ ...prev, descricao_erro: e.target.value }))}
              placeholder="Descreva o erro ocorrido, quando acontece, mensagens de erro..."
              rows={4}
              required
            />
          </div>
        )}

        {selectedType === 'recarga' && (
          <div className="space-y-2">
            <Label htmlFor="descricao_funcional">Detalhes do Pedido *</Label>
            <Textarea
              id="descricao_funcional"
              value={formData.descricao_funcional}
              onChange={(e) => setFormData(prev => ({ ...prev, descricao_funcional: e.target.value }))}
              placeholder="Informe a quantidade de BBs desejada ou plano..."
              rows={3}
              required
            />
          </div>
        )}

        {selectedType === 'outro' && (
          <>
            <div className="space-y-2">
              <Label htmlFor="nome_chatbot">Assunto *</Label>
              <Input
                id="nome_chatbot"
                value={formData.nome_chatbot}
                onChange={(e) => setFormData(prev => ({ ...prev, nome_chatbot: e.target.value }))}
                placeholder="Título do assunto"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="descricao_funcional">Descrição *</Label>
              <Textarea
                id="descricao_funcional"
                value={formData.descricao_funcional}
                onChange={(e) => setFormData(prev => ({ ...prev, descricao_funcional: e.target.value }))}
                placeholder="Descreva detalhadamente sua solicitação..."
                rows={4}
                required
              />
            </div>
          </>
        )}

        {/* Urgência */}
        <div className="space-y-2">
          <Label>Urgência</Label>
          <div className="flex gap-2">
            {['baixa', 'normal', 'alta'].map((urg) => (
              <Button
                key={urg}
                type="button"
                size="sm"
                variant={
                  formData.urgencia === urg
                    ? urg === 'alta'
                      ? 'destructive'
                      : urg === 'baixa'
                        ? 'secondary'
                        : 'default'
                    : 'outline'
                }
                onClick={() => setFormData(prev => ({ ...prev, urgencia: urg }))}
              >
                {urg.charAt(0).toUpperCase() + urg.slice(1)}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            disabled={loading}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Voltar
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="flex-1"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Enviando...
              </>
            ) : (
              'Enviar Solicitação'
            )}
          </Button>
        </div>
      </form>
    );
  };

  const renderTypeSelection = () => (
    <div className="grid grid-cols-1 gap-3">
      {solicitations.map((sol) => {
        const Icon = sol.icon;
        return (
          <Card 
            key={sol.type}
            className="cursor-pointer hover:border-primary transition-colors"
            onClick={() => handleSelectType(sol.type)}
          >
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-muted ${sol.color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-sm">{sol.title}</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {sol.description}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {submitted ? 'Sucesso!' : selectedType ? 'Detalhes da Solicitação' : 'O que você precisa?'}
          </DialogTitle>
          {!submitted && (
            <DialogDescription>
              {selectedType 
                ? 'Preencha os detalhes abaixo para enviar sua solicitação'
                : 'Selecione o tipo de solicitação que deseja fazer'}
            </DialogDescription>
          )}
        </DialogHeader>

        {submitted ? renderSuccessState() : selectedType ? renderForm() : renderTypeSelection()}
      </DialogContent>
    </Dialog>
  );
}
