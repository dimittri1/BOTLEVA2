import { jsPDF } from 'jspdf';

// Utility: adds text with automatic line wrapping and pagination
function addWrappedText(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const lines = doc.splitTextToSize(text, maxWidth) as string[];
  for (const line of lines) {
    if (y > 280) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, x, y);
    y += lineHeight;
  }
  return y;
}

export function downloadSummaryPDF(chatbotName: string, dateLabel: string, summary: string) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;
  const maxWidth = 515; // a4 width 595 - margins
  let y = 50;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`Resumo Inteligente das Conversas`, marginX, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Chatbot: ${chatbotName}`, marginX, y);
  y += 16;
  if (dateLabel) {
    doc.text(`Data: ${dateLabel}`, marginX, y);
    y += 16;
  }

  y += 6;
  doc.setDrawColor(200);
  doc.line(marginX, y, marginX + maxWidth, y);
  y += 18;

  // Convert basic markdown to plain text with simple emphasis markers removed
  const clean = summary
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/\r?\n/g, '\n');

  doc.setFontSize(12);
  y = addWrappedText(doc, clean, marginX, y, maxWidth, 16);

  const fileName = `resumo-${chatbotName.replace(/\s+/g, '-')}${dateLabel ? '-' + dateLabel.replace(/\//g, '-') : ''}.pdf`;
  doc.save(fileName);
}

export function downloadConversationPDF(chatbotName: string, dateISO: string | null, sessions: Array<{ sessao_id: string; dominio: string; origem: string; modo: string; first_message: string; messages: any[]; }>) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 40;
  const maxWidth = 515;
  let y = 50;

  const dateLabel = dateISO ? new Date(dateISO).toLocaleDateString() : '';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`Conversas do Chatbot`, marginX, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Chatbot: ${chatbotName}`, marginX, y);
  y += 16;
  if (dateLabel) {
    doc.text(`Data: ${dateLabel}`, marginX, y);
    y += 16;
  }

  y += 6;
  doc.setDrawColor(200);
  doc.line(marginX, y, marginX + maxWidth, y);
  y += 18;

  doc.setFontSize(12);

  for (const session of sessions) {
    // Session header
    doc.setFont('helvetica', 'bold');
    y = addWrappedText(doc, `Sessão: ${session.sessao_id}`, marginX, y, maxWidth, 16);
    doc.setFont('helvetica', 'normal');
    y = addWrappedText(doc, `Início: ${new Date(session.first_message).toLocaleTimeString()}  •  Modo: ${session.modo}  •  Origem: ${session.origem}  •  Domínio: ${session.dominio || 'app-interno'}`, marginX, y, maxWidth, 16);

    // Messages
    for (const msg of session.messages) {
      y += 8;
      if (y > 280) { doc.addPage(); y = 40; }

      // User message
      doc.setFont('helvetica', 'bold');
      y = addWrappedText(doc, `Usuário (${new Date(msg.criado_em).toLocaleTimeString()}):`, marginX, y, maxWidth, 16);
      doc.setFont('helvetica', 'normal');
      y = addWrappedText(doc, String(msg.mensagem || ''), marginX + 16, y, maxWidth - 16, 16);

      if (msg.resposta) {
        y += 6;
        doc.setFont('helvetica', 'bold');
        y = addWrappedText(doc, 'Chatbot:', marginX, y, maxWidth, 16);
        doc.setFont('helvetica', 'normal');
        const reply = String(msg.resposta)
          .replace(/\*\*(.*?)\*\*/g, '$1')
          .replace(/\*(.*?)\*/g, '$1')
          .replace(/\n/g, ' ');
        y = addWrappedText(doc, reply, marginX + 16, y, maxWidth - 16, 16);
      }
    }

    y += 12;
    doc.setDrawColor(220);
    doc.line(marginX, y, marginX + maxWidth, y);
    y += 18;
  }

  const fileName = `conversas-${chatbotName.replace(/\s+/g, '-')}${dateLabel ? '-' + dateLabel.replace(/\//g, '-') : ''}.pdf`;
  doc.save(fileName);
}
