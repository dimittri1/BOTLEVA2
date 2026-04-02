import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  chatbot: {
    id: string;
    nome: string;
    n8n_endpoint_url?: string | null;
  } | null;
  onSaved?: (chatbot: any) => void;
}

export default function N8nIntegrationModal({ isOpen, onClose, chatbot, onSaved }: Props) {
  const { toast } = useToast();
  const [endpoint, setEndpoint] = useState<string>('');
  const [saving, setSaving] = useState(false);

  // Sync internal state when chatbot changes
  useEffect(() => {
    setEndpoint(chatbot?.n8n_endpoint_url || '');
  }, [chatbot]);

  const handleSave = async () => {
    if (!chatbot) return;
    setSaving(true);
    try {
      const payload = { n8n_endpoint_url: endpoint?.trim() ? endpoint.trim() : null } as any;
      const { data, error } = await supabase
        .from('chatbots')
        .update(payload)
        .eq('id', chatbot.id)
        .select()
        .single();

      if (error) throw error;

      toast({
        title: 'Salvo',
        description: payload.n8n_endpoint_url
          ? 'Endpoint n8n configurado. As próximas conversas usarão o n8n com fallback automático.'
          : 'Endpoint removido. O chatbot voltará a usar a API padrão.',
      });

      onSaved?.(data);
      onClose();
    } catch (e: any) {
      console.error('Erro ao salvar endpoint n8n:', e);
      toast({
        title: 'Erro',
        description: e?.message || 'Não foi possível salvar a configuração',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = () => setEndpoint('');

  const statusActive = Boolean(endpoint?.trim());

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Integração com n8n</DialogTitle>
          <DialogDescription>
            Defina um endpoint n8n para o chatbot {chatbot?.nome}. Em caso de falha, haverá fallback automático para a API padrão.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Status atual</p>
              <div className="flex items-center gap-2 mt-1">
                {statusActive ? (
                  <Badge>🔗 Endpoint Ativo</Badge>
                ) : (
                  <Badge variant="secondary">🔐 API Padrão</Badge>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="n8n_url">URL do Endpoint n8n</Label>
            <div className="flex gap-2">
              <Input
                id="n8n_url"
                type="url"
                placeholder="https://seu-endpoint.n8n.cloud/webhook/..."
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
              />
              {endpoint?.trim() && (
                <Button type="button" variant="destructive" onClick={handleRemove}>
                  Remover
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {statusActive
                ? '✓ Mensagens irão para o n8n. Em falha, o sistema usa automaticamente a API padrão.'
                : 'ℹ️ Sem endpoint configurado, o chatbot usa a API padrão.'}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar' }
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
