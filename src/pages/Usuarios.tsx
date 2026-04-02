import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Users, Search, Plus, MoreHorizontal, Settings, Bot } from 'lucide-react';
import UserModal from '@/components/Usuarios/UserModal';
import UserChatbotsModal from '@/components/Usuarios/UserChatbotsModal';

interface Usuario {
  id: string;
  nome: string;
  email: string;
  tipo: 'admin' | 'usuario';
  ativo: boolean;
  criado_em: string;
  empresa?: string;
}

export default function Usuarios() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Usuario | undefined>();
  const [chatbotsModalOpen, setChatbotsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<Usuario | undefined>();

  useEffect(() => {
    const initAndFetch = async () => {
      if (user?.tipo === 'admin' && user?.id) {
        // CRÍTICO: Definir contexto RLS antes de buscar dados
        try {
          await supabase.rpc('set_current_user_id', { user_uuid: user.id });
          console.log('[Usuarios] Contexto RLS definido para:', user.id);
        } catch (rpcError) {
          console.error('[Usuarios] Erro ao definir contexto RLS:', rpcError);
        }
        await fetchUsuarios();
      }
    };
    initAndFetch();
  }, [user?.id, user?.tipo]);

  const fetchUsuarios = async () => {
    try {
      setLoading(true);
      
      // Garantir contexto RLS
      if (user?.id) {
        await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      }
      
      const { data, error } = await supabase
        .from('usuarios')
        .select('*')
        .order('criado_em', { ascending: false });

      if (error) {
        console.error('[Usuarios] Erro ao buscar:', error);
        throw error;
      }
      
      console.log('[Usuarios] Usuários carregados:', data?.length || 0);
      setUsuarios(data || []);
    } catch (error) {
      console.error('[Usuarios] Error fetching users:', error);
      toast({
        title: "Erro",
        description: "Erro ao carregar usuários",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEditUser = (usuario: Usuario) => {
    setEditingUser(usuario);
    setUserModalOpen(true);
  };

  const handleCreateUser = () => {
    setEditingUser(undefined);
    setUserModalOpen(true);
  };

  const handleViewChatbots = (usuario: Usuario) => {
    setSelectedUser(usuario);
    setChatbotsModalOpen(true);
  };

  const filteredUsuarios = usuarios.filter(usuario =>
    usuario.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    usuario.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getUserInitials = (nome: string) => {
    return nome.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  };

  if (user?.tipo !== 'admin') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-96 glass-card">
          <CardHeader>
            <CardTitle>Acesso Negado</CardTitle>
            <CardDescription>
              Esta página é restrita para administradores.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-brand">Gestão de Usuários</h1>
          <p className="text-muted-foreground">
            Gerencie todos os usuários do sistema
          </p>
        </div>
        <Button onClick={handleCreateUser} className="button-primary gap-2">
          <Plus className="w-4 h-4" />
          Novo Usuário
        </Button>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar usuários..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
          ))
        ) : filteredUsuarios.length > 0 ? (
          filteredUsuarios.map((usuario) => (
            <Card key={usuario.id} className="glass-card hover:shadow-glow transition-all duration-300">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar className="w-10 h-10">
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {getUserInitials(usuario.nome)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium truncate">{usuario.nome}</p>
                      <p className="text-sm text-muted-foreground truncate">
                        {usuario.email}
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge 
                      variant={usuario.tipo === 'admin' ? 'default' : 'secondary'}
                      className={usuario.tipo === 'admin' ? 'bg-green-primary' : ''}
                    >
                      {usuario.tipo === 'admin' ? 'Administrador' : 'Usuário'}
                    </Badge>
                    <Badge 
                      variant={usuario.ativo ? 'default' : 'destructive'}
                      className={usuario.ativo ? 'bg-green-primary' : ''}
                    >
                      {usuario.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </div>
                  
                  {usuario.empresa && (
                    <p className="text-sm text-muted-foreground">
                      Empresa: {usuario.empresa}
                    </p>
                  )}
                  
                  <p className="text-sm text-muted-foreground">
                    Criado em: {new Date(usuario.criado_em).toLocaleDateString('pt-BR')}
                  </p>
                  
                  <div className="flex gap-2 pt-2">
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="flex-1"
                      onClick={() => handleEditUser(usuario)}
                    >
                      <Settings className="w-3 h-3 mr-1" />
                      Editar
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="flex-1"
                      onClick={() => handleViewChatbots(usuario)}
                    >
                      <Bot className="w-3 h-3 mr-1" />
                      Chatbots
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nenhum usuário encontrado</h3>
            <p className="text-muted-foreground mb-4">
              {searchTerm ? 'Tente ajustar sua busca' : 'Ainda não há usuários cadastrados'}
            </p>
            {!searchTerm && (
              <Button onClick={handleCreateUser} className="button-primary gap-2">
                <Plus className="w-4 h-4" />
                Criar Primeiro Usuário
              </Button>
            )}
          </div>
        )}
      </div>

      <UserModal
        isOpen={userModalOpen}
        onClose={() => {
          setUserModalOpen(false);
          setEditingUser(undefined);
        }}
        user={editingUser}
        onSave={fetchUsuarios}
      />

      {selectedUser && (
        <UserChatbotsModal
          isOpen={chatbotsModalOpen}
          onClose={() => {
            setChatbotsModalOpen(false);
            setSelectedUser(undefined);
          }}
          user={selectedUser}
        />
      )}
    </div>
  );
}