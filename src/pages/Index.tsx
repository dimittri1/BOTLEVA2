import { useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import AdminDashboard from '@/components/Dashboard/AdminDashboard';
import UserDashboard from '@/components/Dashboard/UserDashboard';
import { Loader2 } from 'lucide-react';

export default function Index() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      // Redirect to public page when not authenticated
      navigate('/botlevaservicos');
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <img 
            src="/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png" 
            alt="BotLeva"
            className="w-16 h-16 mx-auto mb-4 animate-pulse"
          />
          <div className="flex items-center justify-center gap-2 text-medium-text">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando BotLeva...
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return null; // Will redirect to auth
  }

  // Renderizar dashboard baseado no tipo do usuário
  if (user.tipo === 'admin') {
    return <AdminDashboard />;
  }

  return <UserDashboard />;
}