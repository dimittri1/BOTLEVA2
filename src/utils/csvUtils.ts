// Utilitários para importação e exportação de chatbots em CSV

export interface ChatbotCSVData {
  nome: string;
  categoria: string;
  system_prompt: string;
  temperatura: number;
  url_base: string;
  modo_inicio: boolean;
  modo_conversa: boolean;
  modo_ajuda: boolean;
  conteudo_inicio: string;
  conteudo_ajuda: string;
  conteudo_conversa: string;
  iframe_allowed_modes: string;
  iframe_default_mode: string;
  iframe_extend_enabled: boolean;
  response_markdown: boolean;
  response_links: boolean;
}

export const exportChatbotsToCSV = (chatbots: any[]): string => {
  const headers = [
    'nome',
    'categoria',
    'system_prompt',
    'temperatura',
    'url_base',
    'modo_inicio',
    'modo_conversa',
    'modo_ajuda',
    'conteudo_inicio',
    'conteudo_ajuda',
    'conteudo_conversa',
    'iframe_allowed_modes',
    'iframe_default_mode',
    'iframe_extend_enabled',
    'response_markdown',
    'response_links'
  ];

  const csvRows = [headers.join(',')];

  chatbots.forEach(chatbot => {
    const row = [
      escapeCSVField(chatbot.nome || ''),
      escapeCSVField(chatbot.categoria?.nome || ''),
      escapeCSVField(chatbot.system_prompt || ''),
      chatbot.temperatura || 0.7,
      escapeCSVField(chatbot.url_base || ''),
      chatbot.modos?.inicio || false,
      chatbot.modos?.conversa || false,
      chatbot.modos?.ajuda || false,
      escapeCSVField(chatbot.modo_conteudos?.inicio || ''),
      escapeCSVField(chatbot.modo_conteudos?.ajuda || ''),
      escapeCSVField(chatbot.modo_conteudos?.conversa || ''),
      escapeCSVField((chatbot.iframe_config?.allowedModes || []).join(';')),
      escapeCSVField(chatbot.iframe_config?.defaultMode || 'conversa'),
      chatbot.iframe_config?.extendEnabled || false,
      chatbot.response_format?.markdown || true,
      chatbot.response_format?.links || true
    ];
    csvRows.push(row.join(','));
  });

  return csvRows.join('\n');
};

export const downloadCSV = (csvContent: string, filename: string) => {
  // Adicionar BOM para UTF-8 para garantir encoding correto
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Limpar URL após download
  setTimeout(() => URL.revokeObjectURL(url), 100);
};

export const parseCSVFile = (file: File): Promise<ChatbotCSVData[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const csv = e.target?.result as string;
        
        // Remover BOM se presente
        const cleanCsv = csv.replace(/^\uFEFF/, '');
        
        // Dividir em linhas, preservando quebras dentro de aspas
        const lines = splitCSVLines(cleanCsv);
        
        if (lines.length < 2) {
          reject(new Error('Arquivo CSV deve conter pelo menos uma linha de cabeçalho e uma linha de dados'));
          return;
        }

        // Parse do cabeçalho
        const headers = parseCSVLine(lines[0]).map(h => h.trim());
        const data: ChatbotCSVData[] = [];

        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue;

          const values = parseCSVLine(line);
          
          // Ajustar valores para coincidir com headers se necessário
          while (values.length < headers.length) {
            values.push('');
          }

          const rowData: any = {};
          headers.forEach((header, index) => {
            rowData[header] = values[index] || '';
          });

          // Converter para o formato esperado
          const chatbotData: ChatbotCSVData = {
            nome: String(rowData.nome || '').trim(),
            categoria: String(rowData.categoria || '').trim(),
            system_prompt: String(rowData.system_prompt || '').trim(),
            temperatura: parseFloat(rowData.temperatura) || 0.7,
            url_base: String(rowData.url_base || '').trim(),
            modo_inicio: parseBooleanValue(rowData.modo_inicio),
            modo_conversa: parseBooleanValue(rowData.modo_conversa),
            modo_ajuda: parseBooleanValue(rowData.modo_ajuda),
            conteudo_inicio: String(rowData.conteudo_inicio || '').trim(),
            conteudo_ajuda: String(rowData.conteudo_ajuda || '').trim(),
            conteudo_conversa: String(rowData.conteudo_conversa || '').trim(),
            iframe_allowed_modes: String(rowData.iframe_allowed_modes || 'conversa').trim(),
            iframe_default_mode: String(rowData.iframe_default_mode || 'conversa').trim(),
            iframe_extend_enabled: parseBooleanValue(rowData.iframe_extend_enabled),
            response_markdown: parseBooleanValue(rowData.response_markdown, true),
            response_links: parseBooleanValue(rowData.response_links, true)
          };

          // Validação mais robusta
          if (!chatbotData.nome.trim()) {
            console.warn(`Linha ${i + 1}: Nome é obrigatório. Pulando linha.`);
            continue;
          }

          data.push(chatbotData);
        }

        if (data.length === 0) {
          reject(new Error('Nenhum dado válido encontrado no arquivo CSV'));
          return;
        }

        resolve(data);
      } catch (error) {
        reject(new Error(`Erro ao processar CSV: ${error instanceof Error ? error.message : 'Erro desconhecido'}`));
      }
    };

    reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
    reader.readAsText(file, 'utf-8');
  });
};

// Função auxiliar para fazer parse de uma linha CSV considerando aspas
const parseCSVLine = (line: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  let i = 0;

  while (i < line.length) {
    const char = line[i];
    
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        // Aspas duplas escapadas
        current += '"';
        i += 2;
      } else {
        // Início ou fim de aspas
        inQuotes = !inQuotes;
        i++;
      }
    } else if (char === ',' && !inQuotes) {
      // Separador fora de aspas
      result.push(current.trim());
      current = '';
      i++;
    } else {
      current += char;
      i++;
    }
  }
  
  result.push(current.trim());
  return result;
};

// Função auxiliar para escapar campos CSV adequadamente
const escapeCSVField = (field: string): string => {
  if (!field) return '""';
  
  // Se contém vírgula, quebra de linha ou aspas, precisa ser escapado
  if (field.includes(',') || field.includes('\n') || field.includes('\r') || field.includes('"')) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  
  return `"${field}"`;
};

// Função para dividir CSV em linhas, respeitando quebras dentro de aspas
const splitCSVLines = (csv: string): string[] => {
  const lines: string[] = [];
  let currentLine = '';
  let inQuotes = false;
  
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    
    if (char === '"') {
      inQuotes = !inQuotes;
      currentLine += char;
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (currentLine.trim()) {
        lines.push(currentLine.trim());
        currentLine = '';
      }
    } else {
      currentLine += char;
    }
  }
  
  if (currentLine.trim()) {
    lines.push(currentLine.trim());
  }
  
  return lines;
};

// Função auxiliar para converter valores para boolean
const parseBooleanValue = (value: any, defaultValue: boolean = false): boolean => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    return lower === 'true' || lower === '1' || lower === 'sim' || lower === 'yes';
  }
  return defaultValue;
};