import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const openAIApiKey = Deno.env.get('OPENAI_API_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { mode, prompt, chatbotName, systemPrompt } = await req.json();

    if (!mode || !prompt) {
      throw new Error('Mode and prompt are required');
    }

    let systemMessage = '';
    let userMessage = '';

    if (mode === 'inicio') {
      systemMessage = `Você é um gerador de páginas HTML responsivas e bonitas para chatbots. 
      Crie HTML seguro, responsivo e visualmente atrativo. Use classes do Tailwind CSS.
      Inclua seções navegáveis, botões interativos e design moderno.
      IMPORTANTE: Retorne APENAS o HTML, sem explicações ou texto adicional.
      Use cores harmoniosas e layout profissional.`;
      
      userMessage = `Criar página inicial HTML para o chatbot "${chatbotName}".
      Instruções específicas: ${prompt}
      
      Incluir:
      - Header com nome do chatbot
      - Seções navegáveis
      - Botões de ação
      - Design responsivo
      - Cores atrativas
      - Ícones (use lucide ou emojis)
      
      Contexto do chatbot: ${systemPrompt.slice(0, 200)}...`;
    } else if (mode === 'ajuda') {
      systemMessage = `Você é um formatador de conteúdo de ajuda para chatbots.
      Organize o conteúdo em seções navegáveis com HTML responsivo.
      Use headings, listas, links e formatação clara.
      IMPORTANTE: Retorne APENAS o HTML formatado, sem explicações.
      Crie navegação interna e estrutura bem organizada.`;
      
      userMessage = `Formatar conteúdo de ajuda para o chatbot "${chatbotName}".
      Instruções: ${prompt}
      
      Criar:
      - Seções organizadas
      - Índice navegável  
      - FAQ se apropriado
      - Links úteis
      - Formatação clara
      - Design responsivo
      
      Contexto: ${systemPrompt.slice(0, 200)}...`;
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAIApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemMessage },
          { role: 'user', content: userMessage }
        ],
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || 'OpenAI API error');
    }

    const data = await response.json();
    const generatedContent = data.choices[0].message.content;

    return new Response(JSON.stringify({ 
      content: generatedContent,
      mode: mode 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Error in generate-chatbot-content function:', error);
    return new Response(JSON.stringify({ 
      error: error?.message || 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});