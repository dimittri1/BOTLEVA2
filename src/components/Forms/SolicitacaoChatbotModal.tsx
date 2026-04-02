import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Upload, X } from 'lucide-react';

interface SolicitacaoChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function SolicitacaoChatbotModal({ isOpen, onClose, onSuccess }: SolicitacaoChatbotModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    nome_chatbot: '',
    descricao_funcional: '',
    area_atuacao: '',
    estilo_visual: '',
    preferencias_comportamento: '',
    preferencias_integracao: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    try {
      // Set RLS context before insert
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      const { error } = await supabase
        .from('solicitacoes_chatbot')
        .insert([{
          ...formData,
          usuario_id: user.id,
          tipo_solicitacao: 'novo_chatbot'
        }]);

      if (error) throw error;

      toast({
        title: "Solicitação enviada",
        description: "Sua solicitação foi enviada com sucesso. Aguarde o retorno do administrador.",
      });

      setFormData({
        nome_chatbot: '',
        descricao_funcional: '',
        area_atuacao: '',
        estilo_visual: '',
        preferencias_comportamento: '',
        preferencias_integracao: ''
      });

      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Erro ao enviar solicitação:', error);
      toast({
        title: "Erro",
        description: "Erro ao enviar solicitação. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Solicitar Novo Chatbot</DialogTitle>
          <DialogDescription>
            Preencha os dados abaixo para solicitar a criação de um novo chatbot personalizado
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="nome_chatbot">Nome do Chatbot *</Label>
            <Input
              id="nome_chatbot"
              value={formData.nome_chatbot}
              onChange={(e) => handleChange('nome_chatbot', e.target.value)}
              placeholder="Ex: Atendimento Virtual, Suporte Técnico..."
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="area_atuacao">Área de Atuação *</Label>
            <Select value={formData.area_atuacao} onValueChange={(value) => handleChange('area_atuacao', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a área de atuação" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="atendimento">Atendimento ao Cliente</SelectItem>
                <SelectItem value="vendas">Vendas</SelectItem>
                <SelectItem value="suporte">Suporte Técnico</SelectItem>
                <SelectItem value="marketing">Marketing</SelectItem>
                <SelectItem value="recursos-humanos">Recursos Humanos</SelectItem>
                <SelectItem value="financeiro">Financeiro</SelectItem>
                <SelectItem value="educacao">Educação</SelectItem>
                <SelectItem value="saude">Saúde</SelectItem>
                <SelectItem value="juridico">Jurídico</SelectItem>
                <SelectItem value="outros">Outros</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="descricao_funcional">Descrição Funcional *</Label>
            <Textarea
              id="descricao_funcional"
              value={formData.descricao_funcional}
              onChange={(e) => handleChange('descricao_funcional', e.target.value)}
              placeholder="Descreva detalhadamente qual será a função do chatbot, que tipos de perguntas deve responder, quais problemas deve resolver..."
              rows={4}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="estilo_visual">Estilo Visual Desejado</Label>
            <Select value={formData.estilo_visual} onValueChange={(value) => handleChange('estilo_visual', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o estilo visual" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="moderno">Moderno e Minimalista</SelectItem>
                <SelectItem value="corporativo">Corporativo e Profissional</SelectItem>
                <SelectItem value="amigavel">Amigável e Colorido</SelectItem>
                <SelectItem value="elegante">Elegante e Sofisticado</SelectItem>
                <SelectItem value="personalizado">Personalizado (especificar nas observações)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="preferencias_comportamento">Preferências de Comportamento</Label>
            <Textarea
              id="preferencias_comportamento"
              value={formData.preferencias_comportamento}
              onChange={(e) => handleChange('preferencias_comportamento', e.target.value)}
              placeholder="Como o chatbot deve se comportar? Ex: formal, informal, amigável, técnico, direto ao ponto..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="preferencias_integracao">Preferências de Integração</Label>
            <Textarea
              id="preferencias_integracao"
              value={formData.preferencias_integracao}
              onChange={(e) => handleChange('preferencias_integracao', e.target.value)}
              placeholder="Precisa integrar com algum sistema específico? WhatsApp, CRM, email, etc..."
              rows={3}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={loading || !formData.nome_chatbot || !formData.descricao_funcional || !formData.area_atuacao}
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
      </DialogContent>
    </Dialog>
  );
}