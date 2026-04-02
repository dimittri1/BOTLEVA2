import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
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
import { useToast } from "@/hooks/use-toast";
import { Folder, Plus, Pencil, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Categoria {
  id: string;
  nome: string;
}

interface CategoryManagerProps {
  isOpen: boolean;
  onClose: () => void;
  categorias: Categoria[];
  onRefresh: () => void;
}

export default function CategoryManager({
  isOpen,
  onClose,
  categorias,
  onRefresh
}: CategoryManagerProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState<Categoria | null>(null);
  const [editName, setEditName] = useState('');
  const [deletingCategory, setDeletingCategory] = useState<Categoria | null>(null);
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!newCategoryName.trim()) {
      toast({
        title: "Erro",
        description: "Digite um nome para a categoria",
        variant: "destructive",
      });
      return;
    }

    if (!user?.id) {
      toast({
        title: "Erro",
        description: "Usuário não autenticado",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      // CRÍTICO: Definir contexto do usuário para RLS
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      const { error } = await supabase
        .from('categorias')
        .insert([{ 
          nome: newCategoryName.trim(),
          usuario_id: user.id 
        }]);

      if (error) throw error;

      toast({
        title: "Sucesso",
        description: "Categoria criada com sucesso",
      });
      
      setNewCategoryName('');
      onRefresh();
    } catch (error) {
      console.error('Error creating category:', error);
      toast({
        title: "Erro",
        description: "Erro ao criar categoria",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!editName.trim() || !editingCategory || !user?.id) return;

    setLoading(true);
    try {
      // CRÍTICO: Definir contexto do usuário para RLS
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      const { error } = await supabase
        .from('categorias')
        .update({ nome: editName.trim() })
        .eq('id', editingCategory.id);

      if (error) throw error;

      toast({
        title: "Sucesso",
        description: "Categoria atualizada com sucesso",
      });
      
      setEditingCategory(null);
      setEditName('');
      onRefresh();
    } catch (error) {
      console.error('Error updating category:', error);
      toast({
        title: "Erro",
        description: "Erro ao atualizar categoria",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingCategory || !user?.id) return;

    setLoading(true);
    try {
      // CRÍTICO: Definir contexto do usuário para RLS
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });

      // Verificar se há chatbots usando esta categoria
      const { data: chatbots, error: checkError } = await supabase
        .from('chatbots')
        .select('id')
        .eq('categoria_id', deletingCategory.id);

      if (checkError) throw checkError;

      if (chatbots && chatbots.length > 0) {
        toast({
          title: "❌ Não é possível eliminar esta categoria",
          description: `Esta categoria possui ${chatbots.length} chatbot${chatbots.length > 1 ? 's' : ''} associado${chatbots.length > 1 ? 's' : ''}. Por motivos de segurança, você deve primeiro mover ${chatbots.length > 1 ? 'os chatbots' : 'o chatbot'} para outra categoria ou eliminá-${chatbots.length > 1 ? 'los' : 'lo'} antes de excluir esta categoria.`,
          variant: "destructive",
        });
        setDeletingCategory(null);
        setLoading(false);
        return;
      }

      const { error } = await supabase
        .from('categorias')
        .delete()
        .eq('id', deletingCategory.id);

      if (error) throw error;

      toast({
        title: "Sucesso",
        description: "Categoria excluída com sucesso",
      });
      
      setDeletingCategory(null);
      onRefresh();
    } catch (error) {
      console.error('Error deleting category:', error);
      toast({
        title: "Erro",
        description: "Erro ao excluir categoria",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Folder className="h-5 w-5" />
              Gerenciar Categorias
            </DialogTitle>
            <DialogDescription>
              Crie, edite ou exclua categorias para organizar seus chatbots
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Nova Categoria */}
            <div className="space-y-2">
              <Label>Nova Categoria</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Nome da categoria"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                />
                <Button onClick={handleCreate} disabled={loading} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Criar
                </Button>
              </div>
            </div>

            {/* Lista de Categorias */}
            <div className="space-y-2">
              <Label>Categorias Existentes</Label>
              <div className="border rounded-lg divide-y max-h-[400px] overflow-y-auto">
                {categorias.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    <Folder className="h-12 w-12 mx-auto mb-2 opacity-20" />
                    <p>Nenhuma categoria criada</p>
                  </div>
                ) : (
                  categorias.map((categoria) => (
                    <div key={categoria.id} className="p-3 flex items-center justify-between hover:bg-muted/50">
                      <div className="flex items-center gap-2">
                        <Folder className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{categoria.nome}</span>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingCategory(categoria);
                            setEditName(categoria.nome);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingCategory(categoria)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog de Edição */}
      <Dialog open={!!editingCategory} onOpenChange={() => setEditingCategory(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Categoria</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome da Categoria</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleEdit()}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditingCategory(null)}>
                Cancelar
              </Button>
              <Button onClick={handleEdit} disabled={loading}>
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog de Confirmação de Exclusão */}
      <AlertDialog open={!!deletingCategory} onOpenChange={() => setDeletingCategory(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>⚠️ Confirmar Exclusão de Categoria</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                Tem certeza que deseja excluir a categoria <strong>"{deletingCategory?.nome}"</strong>?
              </p>
              <p className="text-sm text-muted-foreground">
                ⚠️ Esta ação não pode ser desfeita. A categoria só pode ser eliminada se não contiver chatbots.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={loading}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
