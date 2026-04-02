import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate, Link } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, ArrowLeft } from 'lucide-react';

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { signIn, signUp, user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Redirecionar se já estiver logado
  useEffect(() => {
    if (user) {
      // Todos os usuários vão para a rota raiz - o Index.tsx decide qual dashboard mostrar
      navigate('/');
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await signIn(email, password);
        if (error) {
          toast({
            title: "Erro de autenticação",
            description: error.message || "Email ou senha incorretos",
            variant: "destructive",
          });
          setLoading(false);
        } else {
          toast({
            title: "Login realizado",
            description: "Bem-vindo ao BotLeva!",
          });
          // Redirecionar imediatamente após login bem-sucedido
          // O useEffect também fará isso, mas garantimos aqui
          console.log('[AUTH] Login bem-sucedido, redirecionando...');
          navigate('/');
        }
      } else {
        const { error } = await signUp(email, password, name);
        if (error) {
          toast({
            title: "Erro no cadastro",
            description: error.message || "Erro inesperado",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Cadastro realizado",
            description: "Usuário criado com sucesso",
          });
          setIsLogin(true);
        }
        setLoading(false);
      }
    } catch (error: any) {
      console.error('[AUTH] Erro no handleSubmit:', error);
      toast({
        title: "Erro",
        description: "Erro inesperado. Tente novamente.",
        variant: "destructive",
      });
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex items-center justify-center mb-8">
          <div className="relative">
            <img 
              src="/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png" 
              alt="BotLeva"
              className="w-24 h-24 animate-float"
            />
            <div className="absolute inset-0 bg-green-primary/20 rounded-full blur-xl animate-glow"></div>
          </div>
        </div>

        {/* Card de Login/Cadastro */}
        <Card className="glass-card border-border/50 shadow-card">
          <CardHeader className="text-center space-y-2">
            <CardTitle className="text-2xl font-bold text-brand">
              {isLogin ? 'Entrar no BotLeva' : 'Criar Conta'}
            </CardTitle>
            <CardDescription className="text-medium-text">
              {isLogin 
                ? 'Acesse sua plataforma de chatbots inteligentes'
                : 'Junte-se à revolução dos chatbots'
              }
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-light-text">Nome completo</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Seu nome"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required={!isLogin}
                    className="bg-dark-surface border-dark-border focus:border-green-primary"
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email" className="text-light-text">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="bg-dark-surface border-dark-border focus:border-green-primary"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-light-text">Senha</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Sua senha"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="bg-dark-surface border-dark-border focus:border-green-primary"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full button-primary h-11"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    {isLogin ? 'Entrando...' : 'Criando conta...'}
                  </>
                ) : (
                  isLogin ? 'Entrar' : 'Criar Conta'
                )}
              </Button>
            </form>

            {/* Toggle Login/Cadastro */}
            <div className="text-center space-y-2">
              <Button
                variant="ghost"
                onClick={() => setIsLogin(!isLogin)}
                className="text-medium-text hover:text-accent"
              >
                {isLogin 
                  ? 'Não tem uma conta? Cadastre-se'
                  : 'Já tem uma conta? Entre aqui'
                }
              </Button>
              
              {/* Botão Voltar para BotLevaServiços */}
              <div>
                <Link to="/botlevaservicos">
                  <Button
                    variant="outline"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Voltar para BotLevaServiços
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}