import { useState, useEffect } from 'react';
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
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, Trash2 } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

interface PermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatbot: {
    id: string;
    nome: string;
    usuario_id?: string;
  };
}

interface Usuario {
  id: string;
  nome: string;
  email: string;
}

interface Permission {
  id: string;
  usuario_id: string;
  pode_editar: boolean;
  pode_personalizar: boolean;
  pode_ver_logs: boolean;
  pode_copiar_embed: boolean;
  pode_mudar_modos: boolean;
  pode_mudar_temperatura: boolean;
  usuario: Usuario;
}

export default function PermissionsModal({ isOpen, onClose, chatbot }: PermissionsModalProps) {
  const { toast } = useToast();
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [addingUser, setAddingUser] = useState(false);

  useEffect(() => {
    if (isOpen && chatbot) {
      fetchPermissions();
      fetchUsuarios();
    }
  }, [isOpen, chatbot]);

  const fetchPermissions = async () => {
    if (!chatbot) return;
    
    try {
      const { data, error } = await supabase
        .from('chatbot_permissoes')
        .select(`
          *,
          usuario:usuarios(id, nome, email)
        `)
        .eq('chatbot_id', chatbot.id)
        .order('criado_em', { ascending: false });

      if (error) throw error;
      setPermissions(data || []);
    } catch (error) {
      console.error('Error fetching permissions:', error);
      toast({
        title: "Erro",
        description: "Erro ao carregar permissões",
        variant: "destructive",
      });
    }
  };

  const fetchUsuarios = async () => {
    if (!chatbot) return;
    
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, nome, email')
        .eq('ativo', true)
        .neq('tipo', 'admin') // Admins já têm acesso total
        .neq('id', chatbot.usuario_id) // Excluir o dono do chatbot
        .order('nome');

      if (error) throw error;
      setUsuarios(data || []);
    } catch (error) {
      console.error('Error fetching usuarios:', error);
    }
  };

  const handleAddPermission = async (usuarioId: string) => {
    try {
      setLoading(true);
      
      const { error } = await supabase
        .from('chatbot_permissoes')
        .insert([{
          chatbot_id: chatbot.id,
          usuario_id: usuarioId,
          pode_editar: false,
          pode_personalizar: false,
          pode_ver_logs: false,
          pode_copiar_embed: true,
          pode_mudar_modos: false,
          pode_mudar_temperatura: false
        }]);

      if (error) throw error;

      toast({
        title: "Sucesso",
        description: "Permissão adicionada com sucesso",
      });

      fetchPermissions();
      setAddingUser(false);
      setSearchTerm('');
    } catch (error: any) {
      console.error('Error adding permission:', error);
      toast({
        title: "Erro",
        description: error.message || "Erro ao adicionar permissão",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePermission = async (permissionId: string, field: string, value: boolean) => {
    try {
      const { error } = await supabase
        .from('chatbot_permissoes')
        .update({ [field]: value })
        .eq('id', permissionId);

      if (error) throw error;

      setPermissions(prev => 
        prev.map(p => 
          p.id === permissionId 
            ? { ...p, [field]: value }
            : p
        )
      );

      toast({
        title: "Sucesso",
        description: "Permissão atualizada",
      });
    } catch (error: any) {
      console.error('Error updating permission:', error);
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar permissão",
        variant: "destructive",
      });
    }
  };

  const handleRemovePermission = async (permissionId: string) => {
    try {
      const { error } = await supabase
        .from('chatbot_permissoes')
        .delete()
        .eq('id', permissionId);

      if (error) throw error;

      setPermissions(prev => prev.filter(p => p.id !== permissionId));
      
      toast({
        title: "Sucesso",
        description: "Permissão removida",
      });
    } catch (error: any) {
      console.error('Error removing permission:', error);
      toast({
        title: "Erro",
        description: error.message || "Erro ao remover permissão",
        variant: "destructive",
      });
    }
  };

  const filteredUsuarios = usuarios.filter(usuario => {
    // Excluir usuários que já têm permissão
    const hasPermission = permissions.some(p => p.usuario_id === usuario.id);
    if (hasPermission) return false;

    // Filtrar por termo de busca
    if (searchTerm) {
      return usuario.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
             usuario.email.toLowerCase().includes(searchTerm.toLowerCase());
    }
    return true;
  });

  return (
    <Dialog open={isOpen && !!chatbot} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Permissões do Chatbot: {chatbot?.nome}</DialogTitle>
          <DialogDescription>
            Gerencie quem pode acessar e modificar este chatbot
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 flex gap-6 overflow-hidden">
          {/* Lista de Permissões Existentes */}
          <div className="flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Usuários com Acesso ({permissions.length})</h3>
              <Button
                size="sm"
                onClick={() => setAddingUser(!addingUser)}
                className="gap-2"
              >
                <Plus className="w-4 h-4" />
                Adicionar Usuário
              </Button>
            </div>

            <ScrollArea className="flex-1">
              <div className="space-y-4">
                {permissions.map((permission) => (
                  <div
                    key={permission.id}
                    className="border rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium">{permission.usuario.nome}</h4>
                        <p className="text-sm text-muted-foreground">{permission.usuario.email}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleRemovePermission(permission.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex items-center justify-between">
                        <Label htmlFor={`editar-${permission.id}`} className="text-sm">
                          Pode Editar
                        </Label>
                        <Switch
                          id={`editar-${permission.id}`}
                          checked={permission.pode_editar}
                          onCheckedChange={(checked) => 
                            handleUpdatePermission(permission.id, 'pode_editar', checked)
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <Label htmlFor={`personalizar-${permission.id}`} className="text-sm">
                          Personalizar
                        </Label>
                        <Switch
                          id={`personalizar-${permission.id}`}
                          checked={permission.pode_personalizar}
                          onCheckedChange={(checked) => 
                            handleUpdatePermission(permission.id, 'pode_personalizar', checked)
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <Label htmlFor={`logs-${permission.id}`} className="text-sm">
                          Ver Logs
                        </Label>
                        <Switch
                          id={`logs-${permission.id}`}
                          checked={permission.pode_ver_logs}
                          onCheckedChange={(checked) => 
                            handleUpdatePermission(permission.id, 'pode_ver_logs', checked)
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <Label htmlFor={`embed-${permission.id}`} className="text-sm">
                          Copiar Embed
                        </Label>
                        <Switch
                          id={`embed-${permission.id}`}
                          checked={permission.pode_copiar_embed}
                          onCheckedChange={(checked) => 
                            handleUpdatePermission(permission.id, 'pode_copiar_embed', checked)
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <Label htmlFor={`modos-${permission.id}`} className="text-sm">
                          Mudar Modos
                        </Label>
                        <Switch
                          id={`modos-${permission.id}`}
                          checked={permission.pode_mudar_modos}
                          onCheckedChange={(checked) => 
                            handleUpdatePermission(permission.id, 'pode_mudar_modos', checked)
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <Label htmlFor={`temp-${permission.id}`} className="text-sm">
                          Mudar Temperatura
                        </Label>
                        <Switch
                          id={`temp-${permission.id}`}
                          checked={permission.pode_mudar_temperatura}
                          onCheckedChange={(checked) => 
                            handleUpdatePermission(permission.id, 'pode_mudar_temperatura', checked)
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}

                {permissions.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>Nenhum usuário com permissões específicas</p>
                    <p className="text-sm">Apenas o dono e admins têm acesso</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Adicionar Usuários */}
          {addingUser && (
            <div className="w-80 border-l pl-6">
              <h3 className="font-semibold mb-4">Adicionar Usuário</h3>
              
              <div className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar usuários..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>

                <ScrollArea className="h-64">
                  <div className="space-y-2">
                    {filteredUsuarios.map((usuario) => (
                      <div
                        key={usuario.id}
                        className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{usuario.nome}</p>
                          <p className="text-sm text-muted-foreground truncate">{usuario.email}</p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleAddPermission(usuario.id)}
                          disabled={loading}
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}

                    {filteredUsuarios.length === 0 && (
                      <div className="text-center py-4 text-muted-foreground">
                        <p className="text-sm">
                          {searchTerm ? 'Nenhum usuário encontrado' : 'Todos os usuários já têm acesso'}
                        </p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-4 border-t">
          <Button onClick={onClose}>Fechar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}