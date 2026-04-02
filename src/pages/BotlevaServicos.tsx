import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  MessageSquare, 
  Zap, 
  Crown, 
  Building2, 
  Rocket, 
  Star, 
  Shield, 
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  Sparkles
} from "lucide-react";

const BotlevaServicos = () => {
  const navigate = useNavigate();

  const pacotesMensais = [
    {
      nome: "Starter",
      preco: "15.000 Kz",
      bbs: "5.000 BBs",
      custoPorBB: "3,0 Kz/BB",
      icon: Rocket,
      destaque: false,
    },
    {
      nome: "Business",
      preco: "50.000 Kz",
      bbs: "20.000 BBs",
      custoPorBB: "2,5 Kz/BB",
      icon: Building2,
      destaque: true,
    },
    {
      nome: "Enterprise",
      preco: "200.000 Kz",
      bbs: "100.000 BBs",
      custoPorBB: "2,0 Kz/BB",
      icon: Crown,
      destaque: false,
    }
  ];

  const recargasAdicionais = [
    {
      nome: "SOS",
      bbs: "2.000 BBs",
      preco: "7.000 Kz",
      custoPorBB: "3,5 Kz/BB",
      icon: Zap
    },
    {
      nome: "Basic",
      bbs: "10.000 BBs",
      preco: "30.000 Kz",
      custoPorBB: "3,0 Kz/BB",
      icon: Star
    },
    {
      nome: "Plus",
      bbs: "50.000 BBs",
      preco: "125.000 Kz",
      custoPorBB: "2,5 Kz/BB",
      icon: TrendingUp
    },
    {
      nome: "Max",
      bbs: "100.000 BBs",
      preco: "200.000 Kz",
      custoPorBB: "2,0 Kz/BB",
      icon: Shield
    }
  ];

  const beneficios = [
    "Chatbots personalizados para o seu negócio",
    "Integração com múltiplas plataformas",
    "Dashboard completo de gestão",
    "Suporte técnico especializado",
    "Relatórios detalhados de uso",
    "Assistente IA customizado"
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl bg-background/80 border-b border-border">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img 
              src="/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png" 
              alt="BotLeva"
              className="w-10 h-10"
            />
            <span className="text-xl font-bold text-foreground">BotLeva</span>
          </div>
          <Button 
            onClick={() => navigate("/auth")}
            className="bg-green-primary hover:bg-green-primary/90 text-primary-foreground font-semibold px-6"
          >
            Iniciar Sessão
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto text-center">
          <Badge className="mb-6 bg-green-primary/20 text-green-primary border-green-primary/30 px-4 py-2">
            <Sparkles className="w-4 h-4 mr-2" />
            Plataforma de Chatbots Inteligentes
          </Badge>
          <h1 className="text-4xl md:text-6xl font-bold text-foreground mb-6 leading-tight">
            Automatize o seu negócio com{" "}
            <span className="text-green-primary">
              Chatbots IA
            </span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
            Crie assistentes virtuais personalizados, gerencie conversas e impulsione o atendimento ao cliente com a BotLeva.
          </p>
          <Button 
            onClick={() => navigate("/auth")}
            size="lg"
            className="bg-green-primary hover:bg-green-primary/90 text-primary-foreground font-semibold px-8 py-6 text-lg"
          >
            Começar Agora
            <ArrowRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </section>

      {/* Pacotes Mensais */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Pacotes Mensais de BBs
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Escolha o plano ideal para o seu volume de mensagens. Cada SMS enviado consome BBs do seu saldo.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {pacotesMensais.map((pacote) => (
              <Card 
                key={pacote.nome}
                className={`relative bg-card border-border backdrop-blur-sm overflow-hidden transition-all duration-300 hover:scale-105 hover:border-green-primary/50 ${
                  pacote.destaque ? "ring-2 ring-green-primary border-green-primary" : ""
                }`}
              >
                {pacote.destaque && (
                  <div className="absolute top-0 left-0 right-0 bg-green-primary text-primary-foreground text-center py-1 text-sm font-semibold">
                    Mais Popular
                  </div>
                )}
                <CardHeader className={pacote.destaque ? "pt-10" : ""}>
                  <div className="w-14 h-14 rounded-2xl bg-green-primary/20 flex items-center justify-center mb-4">
                    <pacote.icon className="w-7 h-7 text-green-primary" />
                  </div>
                  <CardTitle className="text-2xl text-card-foreground">{pacote.nome}</CardTitle>
                  <CardDescription className="text-muted-foreground">
                    Pacote mensal de créditos
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-card-foreground">{pacote.preco}</span>
                    <span className="text-muted-foreground">/mês</span>
                  </div>
                  <div className="space-y-3 mb-6">
                    <div className="flex items-center gap-2 text-card-foreground">
                      <CheckCircle2 className="w-5 h-5 text-green-primary" />
                      <span>{pacote.bbs}</span>
                    </div>
                    <div className="flex items-center gap-2 text-card-foreground">
                      <CheckCircle2 className="w-5 h-5 text-green-primary" />
                      <span>Custo: {pacote.custoPorBB}</span>
                    </div>
                  </div>
                  <Button 
                    onClick={() => navigate("/auth")}
                    className={`w-full ${
                      pacote.destaque 
                        ? "bg-green-primary hover:bg-green-primary/90" 
                        : "bg-secondary hover:bg-secondary/80"
                    } text-secondary-foreground`}
                  >
                    Escolher Plano
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Recargas Adicionais */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="container mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Recargas Adicionais de BBs
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Precisa de mais créditos? Faça uma recarga adicional a qualquer momento.
            </p>
          </div>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
            {recargasAdicionais.map((recarga) => (
              <Card 
                key={recarga.nome}
                className="bg-card border-border backdrop-blur-sm transition-all duration-300 hover:border-green-primary/50"
              >
                <CardContent className="pt-6">
                  <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-4">
                    <recarga.icon className="w-6 h-6 text-green-primary" />
                  </div>
                  <h3 className="text-xl font-bold text-card-foreground mb-2">{recarga.nome}</h3>
                  <p className="text-2xl font-bold text-green-primary mb-1">{recarga.bbs}</p>
                  <p className="text-muted-foreground text-sm mb-1">{recarga.preco}</p>
                  <Badge variant="secondary" className="bg-muted text-muted-foreground">
                    {recarga.custoPorBB}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Benefícios */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
                O que você recebe
              </h2>
              <p className="text-muted-foreground">
                Após login, aceda ao dashboard completo com todas as funcionalidades.
              </p>
            </div>
            
            <div className="grid sm:grid-cols-2 gap-4">
              {beneficios.map((beneficio, index) => (
                <div 
                  key={index}
                  className="flex items-center gap-3 p-4 rounded-xl bg-card border border-border"
                >
                  <CheckCircle2 className="w-5 h-5 text-green-primary flex-shrink-0" />
                  <span className="text-card-foreground">{beneficio}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Plano Personalizado */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="container mx-auto">
          <div className="max-w-3xl mx-auto text-center">
            <div className="w-16 h-16 rounded-2xl bg-yellow-accent/20 flex items-center justify-center mx-auto mb-6">
              <MessageSquare className="w-8 h-8 text-yellow-accent" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Chatbot Personalizado
            </h2>
            <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
              A equipa BotLeva cria um chatbot exclusivo para o seu negócio, com assistente IA customizado às suas necessidades específicas.
            </p>
            <Button 
              onClick={() => navigate("/auth")}
              size="lg"
              className="bg-yellow-accent hover:bg-yellow-accent/90 text-dark-bg font-semibold px-8"
            >
              Solicitar Chatbot Personalizado
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </div>
        </div>
      </section>

      {/* Como Funciona */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Como Funciona
            </h2>
          </div>
          
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex gap-4 p-6 rounded-xl bg-card border border-border">
              <div className="w-10 h-10 rounded-full bg-green-primary/20 flex items-center justify-center flex-shrink-0">
                <span className="text-green-primary font-bold">1</span>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-card-foreground mb-1">Inicie Sessão</h3>
                <p className="text-muted-foreground">Clique em "Iniciar Sessão" e faça login com as suas credenciais.</p>
              </div>
            </div>
            
            <div className="flex gap-4 p-6 rounded-xl bg-card border border-border">
              <div className="w-10 h-10 rounded-full bg-green-primary/20 flex items-center justify-center flex-shrink-0">
                <span className="text-green-primary font-bold">2</span>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-card-foreground mb-1">Solicite o seu Chatbot</h3>
                <p className="text-muted-foreground">A equipa BotLeva cria um chatbot personalizado conforme as suas necessidades.</p>
              </div>
            </div>
            
            <div className="flex gap-4 p-6 rounded-xl bg-card border border-border">
              <div className="w-10 h-10 rounded-full bg-green-primary/20 flex items-center justify-center flex-shrink-0">
                <span className="text-green-primary font-bold">3</span>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-card-foreground mb-1">Gerencie e Acompanhe</h3>
                <p className="text-muted-foreground">Acompanhe o saldo de BBs, visualize relatórios e efetue recargas quando necessário.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Final */}
      <section className="py-20 px-4">
        <div className="container mx-auto text-center">
          <div className="max-w-2xl mx-auto p-8 rounded-2xl bg-green-primary/10 border border-green-primary/30">
            <h2 className="text-3xl font-bold text-foreground mb-4">
              Pronto para começar?
            </h2>
            <p className="text-muted-foreground mb-6">
              Inicie sessão agora e descubra como a BotLeva pode transformar o seu atendimento.
            </p>
            <Button 
              onClick={() => navigate("/auth")}
              size="lg"
              className="bg-green-primary hover:bg-green-primary/90 text-primary-foreground font-semibold px-8"
            >
              Iniciar Sessão
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-border">
        <div className="container mx-auto text-center">
          <p className="text-muted-foreground text-sm">
            © 2026 BotLeva. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default BotlevaServicos;
