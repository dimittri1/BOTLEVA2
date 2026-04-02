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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Lock } from 'lucide-react';
import bcrypt from 'bcryptjs';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: {
    id: string;
    nome: string;
    email: string;
    tipo: 'admin' | 'usuario';
    ativo: boolean;
    empresa?: string;
  };
  onSave?: () => void;
}

export default function UserModal({ isOpen, onClose, user, onSave }: UserModalProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    nome: '',
    email: '',
    tipo: 'usuario' as 'admin' | 'usuario',
    ativo: true,
    empresa: '',
    senha: ''
  });
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (user && isOpen) {
      setFormData({
        nome: user.nome,
        email: user.email,
        tipo: user.tipo,
        ativo: user.ativo,
        empresa: user.empresa || '',
        senha: ''
      });
      setNewPassword('');
      setConfirmPassword('');
    } else if (!user && isOpen) {
      setFormData({
        nome: '',
        email: '',
        tipo: 'usuario',
        ativo: true,
        empresa: '',
        senha: ''
      });
      setNewPassword('');
      setConfirmPassword('');
    }
  }, [user, isOpen]);

  const handleChangePassword = async () => {
    if (!user) return;

    if (!newPassword) {
      toast({
        title: "Erro",
        description: "Digite a nova palavra-passe",
        variant: "destructive",
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: "Erro",
        description: "A palavra-passe deve ter pelo menos 6 caracteres",
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Erro",
        description: "As palavras-passe não coincidem",
        variant: "destructive",
      });
      return;
    }

    setChangingPassword(true);

    try {
      const { data, error } = await supabase.functions.invoke('change-password', {
        body: {
          userId: user.id,
          newPassword,
          adminReset: true
        }
      });

      if (error) {
        throw new Error(error.message || 'Erro ao alterar palavra-passe');
      }

      if ((data as any)?.error) {
        throw new Error((data as any).error);
      }

      toast({
        title: "Sucesso",
        description: "Palavra-passe alterada com sucesso",
      });

      setNewPassword('');
      setConfirmPassword('');

    } catch (error: any) {
      console.error('Error changing password:', error);
      toast({
        title: "Erro",
        description: error.message || "Erro ao alterar palavra-passe",
        variant: "destructive",
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSave = async () => {
    if (!formData.nome || !formData.email) {
      toast({
        title: "Erro",
        description: "Nome e email são obrigatórios",
        variant: "destructive",
      });
      return;
    }

    if (!user && !formData.senha) {
      toast({
        title: "Erro",
        description: "Senha é obrigatória para novos usuários",
        variant: "destructive",
      });
      return;
    }

    if (!user && formData.senha.length < 6) {
      toast({
        title: "Erro",
        description: "A palavra-passe deve ter pelo menos 6 caracteres",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = formData.email.trim().toLowerCase();

      if (user) {
        // Atualizar usuário existente
        const { error } = await supabase
          .from('usuarios')
          .update({
            nome: formData.nome,
            email: normalizedEmail,
            tipo: formData.tipo,
            ativo: formData.ativo,
            empresa: formData.empresa || null,
          })
          .eq('id', user.id);

        if (error) throw error;

        toast({
          title: "Sucesso",
          description: "Usuário atualizado com sucesso",
        });
      } else {
        // Criar novo usuário
        const senhaHash = bcrypt.hashSync(formData.senha, bcrypt.genSaltSync(10));
        const { error } = await supabase
          .from('usuarios')
          .insert([{
            nome: formData.nome,
            email: normalizedEmail,
            tipo: formData.tipo,
            ativo: formData.ativo,
            empresa: formData.empresa || null,
            senha_hash: senhaHash
          }]);

        if (error) throw error;

        toast({
          title: "Sucesso",
          description: "Usuário criado com sucesso",
        });
      }

      onSave?.();
      onClose();
    } catch (error: any) {
      console.error('Error saving user:', error);
      toast({
        title: "Erro",
        description: error.message || "Erro ao salvar usuário",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {user ? 'Editar Usuário' : 'Novo Usuário'}
          </DialogTitle>
          <DialogDescription>
            {user ? 'Edite as informações do usuário' : 'Crie um novo usuário no sistema'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="nome">Nome completo</Label>
            <Input
              id="nome"
              value={formData.nome}
              onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
              placeholder="Nome do usuário"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="email@exemplo.com"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="empresa">Empresa (opcional)</Label>
            <Input
              id="empresa"
              value={formData.empresa}
              onChange={(e) => setFormData({ ...formData, empresa: e.target.value })}
              placeholder="Nome da empresa"
            />
          </div>

          {!user && (
            <div className="space-y-2">
              <Label htmlFor="senha">Senha</Label>
              <Input
                id="senha"
                type="password"
                value={formData.senha}
                onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                placeholder="Senha do usuário"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="tipo">Tipo de usuário</Label>
            <Select
              value={formData.tipo}
              onValueChange={(value: 'admin' | 'usuario') => 
                setFormData({ ...formData, tipo: value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="usuario">Usuário</SelectItem>
                <SelectItem value="admin">Administrador</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="ativo">Usuário ativo</Label>
            <Switch
              id="ativo"
              checked={formData.ativo}
              onCheckedChange={(checked) => 
                setFormData({ ...formData, ativo: checked })
              }
            />
          </div>

          {/* Password Change Section - Only for editing existing users */}
          {user && (
            <div className="pt-4 border-t space-y-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-muted-foreground" />
                <Label className="text-sm font-medium">Alterar Palavra-Passe</Label>
              </div>

              <div className="space-y-2">
                <Label htmlFor="newPassword">Nova palavra-passe</Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nova palavra-passe"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirmar palavra-passe</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirmar palavra-passe"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="button"
                variant="secondary"
                onClick={handleChangePassword}
                disabled={changingPassword || !newPassword}
                className="w-full"
              >
                {changingPassword ? 'Alterando...' : 'Alterar Palavra-Passe'}
              </Button>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? 'Salvando...' : 'Salvar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
