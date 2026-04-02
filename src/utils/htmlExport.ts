// HTML Export utilities for conversations and summaries

const BOTLEVA_LOGO_URL = '/lovable-uploads/bf95778c-25e5-488e-8a8f-4909577c67ec.png';
const BOTLEVA_FALLBACK_SVG = `<svg width="120" height="40" viewBox="0 0 120 40" xmlns="http://www.w3.org/2000/svg">
  <text x="0" y="30" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="#8B5CF6">BotLeva</text>
</svg>`;

function cleanMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/#{1,6}\s*/g, '')
    .replace(/\n/g, '<br>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function getBaseStyles(): string {
  return `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
      
      * { box-sizing: border-box; margin: 0; padding: 0; }
      
      body {
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        line-height: 1.7;
        color: #1f2937;
        background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
        min-height: 100vh;
        padding: 40px 20px;
      }
      
      .container {
        max-width: 850px;
        margin: 0 auto;
        background: #ffffff;
        border-radius: 20px;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0, 0, 0, 0.02);
        overflow: hidden;
      }
      
      .header {
        background: linear-gradient(135deg, #8B5CF6 0%, #7C3AED 50%, #6D28D9 100%);
        color: white;
        padding: 40px 30px;
        text-align: center;
        position: relative;
        overflow: hidden;
      }
      
      .header::before {
        content: '';
        position: absolute;
        top: -50%;
        left: -50%;
        width: 200%;
        height: 200%;
        background: radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 60%);
        animation: shimmer 3s infinite;
      }
      
      @keyframes shimmer {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(180deg); }
      }
      
      .header-content {
        position: relative;
        z-index: 1;
      }
      
      .logo-container {
        background: rgba(255,255,255,0.15);
        backdrop-filter: blur(10px);
        border-radius: 16px;
        padding: 16px 24px;
        display: inline-block;
        margin-bottom: 20px;
        border: 1px solid rgba(255,255,255,0.2);
      }
      
      .header img, .header svg {
        max-width: 140px;
        height: auto;
      }
      
      .header h1 {
        font-size: 28px;
        font-weight: 700;
        margin-bottom: 8px;
        letter-spacing: -0.5px;
      }
      
      .header .subtitle {
        font-size: 16px;
        opacity: 0.95;
        font-weight: 500;
      }
      
      .chatbot-badge {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: rgba(255,255,255,0.2);
        padding: 8px 16px;
        border-radius: 50px;
        margin-top: 16px;
        font-size: 14px;
        font-weight: 500;
      }
      
      .meta {
        display: flex;
        flex-wrap: wrap;
        gap: 20px;
        padding: 24px 32px;
        background: linear-gradient(to bottom, #fafbfc, #ffffff);
        border-bottom: 1px solid #e5e7eb;
      }
      
      .meta-item {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 14px;
        color: #6b7280;
        background: #f3f4f6;
        padding: 10px 16px;
        border-radius: 10px;
        transition: all 0.2s;
      }
      
      .meta-item strong {
        color: #374151;
        font-weight: 600;
      }
      
      .meta-item .icon {
        width: 18px;
        height: 18px;
        color: #8B5CF6;
      }
      
      .content {
        padding: 32px;
      }
      
      .section-title {
        font-size: 13px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: #8B5CF6;
        margin-bottom: 20px;
        padding-bottom: 12px;
        border-bottom: 2px solid #f3f4f6;
      }
      
      .message-group {
        margin-bottom: 28px;
        padding-bottom: 28px;
        border-bottom: 1px solid #f3f4f6;
      }
      
      .message-group:last-child {
        border-bottom: none;
        margin-bottom: 0;
        padding-bottom: 0;
      }
      
      .timestamp {
        text-align: center;
        font-size: 12px;
        color: #9ca3af;
        margin-bottom: 20px;
        position: relative;
      }
      
      .timestamp::before,
      .timestamp::after {
        content: '';
        position: absolute;
        top: 50%;
        width: 80px;
        height: 1px;
        background: linear-gradient(to right, transparent, #e5e7eb);
      }
      
      .timestamp::before { left: 0; }
      .timestamp::after { right: 0; transform: rotate(180deg); }
      
      .timestamp span {
        background: #fff;
        padding: 0 16px;
        position: relative;
      }
      
      .message {
        display: flex;
        gap: 14px;
        margin-bottom: 16px;
        animation: fadeIn 0.3s ease;
      }
      
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
      
      .message.user {
        flex-direction: row-reverse;
      }
      
      .avatar {
        width: 42px;
        height: 42px;
        border-radius: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        font-size: 13px;
        font-weight: 700;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      }
      
      .message.user .avatar {
        background: linear-gradient(135deg, #8B5CF6, #7C3AED);
        color: white;
      }
      
      .message.bot .avatar {
        background: linear-gradient(135deg, #f3f4f6, #e5e7eb);
        color: #4b5563;
      }
      
      .message-content {
        display: flex;
        flex-direction: column;
        max-width: 70%;
      }
      
      .sender-label {
        font-size: 12px;
        font-weight: 600;
        margin-bottom: 6px;
        color: #6b7280;
      }
      
      .message.user .sender-label {
        text-align: right;
        color: #8B5CF6;
      }
      
      .bubble {
        padding: 14px 18px;
        border-radius: 18px;
        font-size: 14px;
        line-height: 1.6;
        box-shadow: 0 2px 6px rgba(0,0,0,0.04);
      }
      
      .message.user .bubble {
        background: linear-gradient(135deg, #8B5CF6, #7C3AED);
        color: white;
        border-bottom-right-radius: 6px;
      }
      
      .message.bot .bubble {
        background: #f8f9fa;
        color: #1f2937;
        border: 1px solid #e5e7eb;
        border-bottom-left-radius: 6px;
      }
      
      .bb-cost {
        font-size: 11px;
        color: #9ca3af;
        margin-top: 10px;
        text-align: right;
        font-weight: 500;
      }
      
      .bb-cost span {
        background: #fef3c7;
        color: #92400e;
        padding: 3px 8px;
        border-radius: 6px;
      }
      
      .summary-container {
        background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
        border-radius: 16px;
        padding: 28px;
        margin: 20px 0;
        border: 1px solid #bae6fd;
      }
      
      .summary-header {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 20px;
        padding-bottom: 16px;
        border-bottom: 1px solid rgba(139, 92, 246, 0.2);
      }
      
      .summary-icon {
        width: 48px;
        height: 48px;
        background: linear-gradient(135deg, #8B5CF6, #7C3AED);
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 20px;
      }
      
      .summary-title {
        font-size: 18px;
        font-weight: 700;
        color: #7c3aed;
      }
      
      .summary-subtitle {
        font-size: 13px;
        color: #6b7280;
        margin-top: 2px;
      }
      
      .summary-content {
        color: #374151;
        font-size: 15px;
        line-height: 1.8;
      }
      
      .summary-content p {
        margin-bottom: 16px;
      }
      
      .summary-content p:last-child {
        margin-bottom: 0;
      }
      
      .summary-section {
        background: white;
        border-radius: 12px;
        padding: 20px;
        margin-top: 16px;
        border: 1px solid #e5e7eb;
      }
      
      .summary-section-title {
        font-size: 14px;
        font-weight: 600;
        color: #8B5CF6;
        margin-bottom: 12px;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      
      .footer {
        text-align: center;
        padding: 28px;
        background: linear-gradient(to bottom, #fafbfc, #f3f4f6);
        border-top: 1px solid #e5e7eb;
      }
      
      .footer-logo {
        margin-bottom: 12px;
      }
      
      .footer-text {
        font-size: 13px;
        color: #6b7280;
      }
      
      .footer-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: #8B5CF6;
        color: white;
        padding: 6px 14px;
        border-radius: 50px;
        font-size: 12px;
        font-weight: 500;
        margin-top: 12px;
      }
      
      code {
        background: #f3f4f6;
        padding: 3px 8px;
        border-radius: 6px;
        font-family: 'Monaco', 'Menlo', monospace;
        font-size: 13px;
        color: #7c3aed;
      }
      
      strong { font-weight: 600; }
      em { font-style: italic; }
      
      @media print {
        body { background: white; padding: 0; }
        .container { box-shadow: none; border-radius: 0; }
      }
    </style>
  `;
}

interface ConversationMessage {
  id: string;
  mensagem: string;
  resposta: string | null;
  criado_em: string;
  bb_consumido: number;
}

interface ConversationSession {
  sessao_id: string;
  messages: ConversationMessage[];
  modo: string;
  first_message: string;
  last_message: string;
  total_bbs: number;
}

export function downloadConversationHTML(
  chatbotName: string,
  session: ConversationSession
) {
  const dateFormatted = new Date(session.first_message).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const messagesHtml = session.messages.map((msg) => {
    const time = new Date(msg.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    return `
      <div class="message-group">
        <div class="timestamp"><span>${time}</span></div>
        <div class="message user">
          <div class="avatar">U</div>
          <div class="message-content">
            <div class="sender-label">Usuário</div>
            <div class="bubble">${escapeHtml(msg.mensagem)}</div>
          </div>
        </div>
        ${msg.resposta ? `
        <div class="message bot">
          <div class="avatar">B</div>
          <div class="message-content">
            <div class="sender-label">${escapeHtml(chatbotName)}</div>
            <div class="bubble">
              ${cleanMarkdown(escapeHtml(msg.resposta))}
              <div class="bb-cost"><span>-${msg.bb_consumido.toFixed(2)} BBs</span></div>
            </div>
          </div>
        </div>
        ` : ''}
      </div>
    `;
  }).join('');

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Conversa - ${escapeHtml(chatbotName)}</title>
  ${getBaseStyles()}
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-content">
        <div class="logo-container">
          ${BOTLEVA_FALLBACK_SVG}
        </div>
        <h1>Histórico de Conversa</h1>
        <div class="subtitle">Exportado do sistema BotLeva</div>
        <div class="chatbot-badge">
          <span>🤖</span>
          <span>${escapeHtml(chatbotName)}</span>
        </div>
      </div>
    </div>
    <div class="meta">
      <div class="meta-item">
        <span class="icon">📅</span>
        <strong>Data:</strong> ${dateFormatted}
      </div>
      <div class="meta-item">
        <span class="icon">⚙️</span>
        <strong>Modo:</strong> ${escapeHtml(session.modo || 'Conversa')}
      </div>
      <div class="meta-item">
        <span class="icon">💬</span>
        <strong>Mensagens:</strong> ${session.messages.length}
      </div>
      <div class="meta-item">
        <span class="icon">⚡</span>
        <strong>BBs Consumidos:</strong> ${session.total_bbs.toFixed(2)}
      </div>
    </div>
    <div class="content">
      <div class="section-title">Histórico da Conversa</div>
      ${messagesHtml}
    </div>
    <div class="footer">
      <div class="footer-logo">${BOTLEVA_FALLBACK_SVG}</div>
      <div class="footer-text">Documento gerado automaticamente pelo sistema BotLeva</div>
      <div class="footer-badge">
        <span>✨</span>
        <span>Exportado em ${new Date().toLocaleDateString('pt-BR')}</span>
      </div>
    </div>
  </div>
</body>
</html>
  `;

  downloadHtmlFile(html, `conversa-${chatbotName.replace(/\s+/g, '-')}-${new Date(session.first_message).toISOString().split('T')[0]}.html`);
}

export function downloadSummaryHTML(
  chatbotName: string,
  dateLabel: string,
  summary: string,
  periodInfo?: string
) {
  // Clean summary text, convert line breaks to paragraphs
  const paragraphs = summary
    .replace(/#{1,6}\s*/g, '')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .split(/\n\n+/)
    .filter(p => p.trim())
    .map(p => `<p>${escapeHtml(p.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('');

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Resumo - ${escapeHtml(chatbotName)}</title>
  ${getBaseStyles()}
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-content">
        <div class="logo-container">
          ${BOTLEVA_FALLBACK_SVG}
        </div>
        <h1>Resumo Inteligente</h1>
        <div class="subtitle">Análise gerada por IA</div>
        <div class="chatbot-badge">
          <span>🤖</span>
          <span>${escapeHtml(chatbotName)}</span>
        </div>
      </div>
    </div>
    <div class="meta">
      <div class="meta-item">
        <span class="icon">📅</span>
        <strong>Data:</strong> ${escapeHtml(dateLabel)}
      </div>
      ${periodInfo ? `
      <div class="meta-item">
        <span class="icon">📊</span>
        <strong>Período:</strong> ${escapeHtml(periodInfo)}
      </div>
      ` : ''}
      <div class="meta-item">
        <span class="icon">🤖</span>
        <strong>Chatbot:</strong> ${escapeHtml(chatbotName)}
      </div>
    </div>
    <div class="content">
      <div class="summary-container">
        <div class="summary-header">
          <div class="summary-icon">✨</div>
          <div>
            <div class="summary-title">Análise do ${escapeHtml(chatbotName)}</div>
            <div class="summary-subtitle">Resumo gerado automaticamente por inteligência artificial</div>
          </div>
        </div>
        <div class="summary-content">
          ${paragraphs}
        </div>
      </div>
    </div>
    <div class="footer">
      <div class="footer-logo">${BOTLEVA_FALLBACK_SVG}</div>
      <div class="footer-text">Resumo gerado por IA • Sistema BotLeva</div>
      <div class="footer-badge">
        <span>✨</span>
        <span>Exportado em ${new Date().toLocaleDateString('pt-BR')}</span>
      </div>
    </div>
  </div>
</body>
</html>
  `;

  const fileName = `resumo-${chatbotName.replace(/\s+/g, '-')}-${dateLabel.replace(/\//g, '-')}.html`;
  downloadHtmlFile(html, fileName);
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function downloadHtmlFile(html: string, filename: string) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
