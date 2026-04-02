import { generateAiText } from "../lib/ai.js";

export async function generateChatbotContent(req, res) {
  try {
    const { mode, prompt, chatbotName, systemPrompt } = req.body || {};

    if (!mode || !prompt) {
      return res.status(400).json({ error: "Mode and prompt are required" });
    }

    let systemMessage = "";
    let userMessage = "";

    if (mode === "inicio") {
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

Contexto do chatbot: ${String(systemPrompt || "").slice(0, 200)}...`;
    } else if (mode === "ajuda") {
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

Contexto: ${String(systemPrompt || "").slice(0, 200)}...`;
    } else {
      return res.status(400).json({ error: "Modo inválido" });
    }

    const data = await generateAiText({
      systemInstruction: systemMessage,
      prompt: userMessage,
      temperature: 0.7,
      maxTokens: 2000,
    });

    return res.json({
      content: data.text || "",
      mode,
      source: data.provider,
      model: data.model,
      fallback_from: data.fallbackFrom || null,
    });
  } catch (error) {
    console.error("[generate-chatbot-content]", error);
    return res.status(500).json({ error: error?.message || "Internal server error" });
  }
}
