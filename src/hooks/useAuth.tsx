import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface Usuario {
  id: string;
  nome: string;
  email: string;
  tipo: 'admin' | 'usuario';
  empresa?: string;
  ativo: boolean;
}

interface Session {
  token: string;
  expires_at: string;
}

interface AuthContextType {
  user: Usuario | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: any }>;
  signUp: (email: string, password: string, name: string) => Promise<{ error?: any }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing session in localStorage
    const checkExistingSession = async () => {
      try {
        const storedSession = localStorage.getItem('botleva_session');
        const storedUser = localStorage.getItem('botleva_user');
        
        if (storedSession && storedUser) {
          const sessionData = JSON.parse(storedSession);
          const userData = JSON.parse(storedUser);
          
          // Check if session is still valid
          const expiresAt = new Date(sessionData.expires_at);
          if (expiresAt > new Date()) {
            // Set the current user ID for RLS policies
            try {
              await supabase.rpc('set_current_user_id', { user_uuid: userData.id });
            } catch (error) {
              console.error('Error setting user context:', error);
            }
            
            setSession(sessionData);
            setUser(userData);
          } else {
            // Session expired, clear storage
            localStorage.removeItem('botleva_session');
            localStorage.removeItem('botleva_user');
          }
        }
      } catch (error) {
        console.error('Error checking existing session:', error);
        localStorage.removeItem('botleva_session');
        localStorage.removeItem('botleva_user');
      }
      
      setLoading(false);
    };

    checkExistingSession();
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      // NÃO definir loading aqui - deixar o componente controlar
      console.log('[useAuth] Iniciando login para:', email);
      
      // Call our custom auth function
      const { data, error } = await supabase.functions.invoke('auth-login', {
        body: { email, password }
      });

      if (error) {
        console.error('[useAuth] Login function error:', error);
        
        // Try to extract the actual error message from the response
        if (error.context && error.context.status === 401) {
          return { error: { message: 'Email ou senha incorretos' } };
        }
        
        // For other errors, try to get the message
        try {
          if (error.message?.includes('non-2xx')) {
            return { error: { message: 'Email ou senha incorretos' } };
          }
        } catch (e) {
          // Ignore parsing errors
        }
        
        return { error: { message: 'Erro de conexão. Tente novamente.' } };
      }

      if (data?.error) {
        console.error('[useAuth] Login error:', data.error);
        return { error: { message: data.error } };
      }

      if (!data?.user || !data?.session) {
        console.error('[useAuth] Resposta inválida:', data);
        return { error: { message: 'Resposta inválida do servidor' } };
      }

      console.log('[useAuth] Login bem-sucedido, usuário:', data.user.email, 'tipo:', data.user.tipo);

      // Store session and user data
      localStorage.setItem('botleva_session', JSON.stringify(data.session));
      localStorage.setItem('botleva_user', JSON.stringify(data.user));
      
      // Set the current user ID for RLS policies
      try {
        await supabase.rpc('set_current_user_id', { user_uuid: data.user.id });
        console.log('[useAuth] Contexto RLS definido para:', data.user.id);
      } catch (rpcError) {
        console.error('[useAuth] Error setting user context:', rpcError);
      }
      
      // Atualizar estado IMEDIATAMENTE
      setSession(data.session);
      setUser(data.user);

      return { error: null };
    } catch (error: any) {
      console.error('[useAuth] Sign in error:', error);
      return { error: { message: 'Erro de conexão' } };
    }
  };

  const signUp = async (email: string, password: string, name: string) => {
    try {
      // For now, signUp is not implemented with custom tables
      // This would require admin privileges to create users
      return { error: { message: 'Cadastro não disponível. Entre em contato com o administrador.' } };
    } catch (error: any) {
      console.error('Sign up error:', error);
      return { error };
    }
  };

  const signOut = async () => {
    try {
      // Clear local storage
      localStorage.removeItem('botleva_session');
      localStorage.removeItem('botleva_user');
      
      // Clear state
      setSession(null);
      setUser(null);
      
      // Redirect to BotLevaServiços (public page)
      window.location.href = '/botlevaservicos';
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const refreshProfile = async () => {
    if (!user?.id) return;
    
    try {
      await supabase.rpc('set_current_user_id', { user_uuid: user.id });
      
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, nome, email, tipo, empresa, ativo')
        .eq('id', user.id)
        .single();
      
      if (error) {
        console.error('Erro ao atualizar perfil:', error);
        return;
      }
      
      if (data) {
        const updatedUser = {
          id: data.id,
          nome: data.nome,
          email: data.email,
          tipo: data.tipo as 'admin' | 'usuario',
          empresa: data.empresa || undefined,
          ativo: data.ativo
        };
        
        setUser(updatedUser);
        localStorage.setItem('botleva_user', JSON.stringify(updatedUser));
      }
    } catch (error) {
      console.error('Erro ao recarregar perfil:', error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
}