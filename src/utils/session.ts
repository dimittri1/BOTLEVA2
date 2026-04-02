// Utility to generate a NEW session id on EVERY call (never reuse old IDs)
// This ensures each page load/reload starts a fresh conversation with no prior context
export function getChatSessionId(chatbotId: string, context: string = 'default'): string {
  try {
    // ALWAYS generate a new ID - never reuse old sessions
    const newId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const key = `botleva_session_${chatbotId}_${context}`;
    // Store the new ID (for potential logging/debugging only)
    localStorage.setItem(key, newId);
    console.log('🆕 Nova sessão gerada automaticamente:', { chatbotId, context, sessionId: newId });
    return newId;
  } catch {
    // Fallback if localStorage not available
    const fallbackId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    console.log('🆕 Nova sessão (fallback):', fallbackId);
    return fallbackId;
  }
}

// Reset session and create new ID - used for "Iniciar nova conversa"
export function resetChatSession(chatbotId: string, context: string = 'default'): string {
  try {
    const key = `botleva_session_${chatbotId}_${context}`;
    // Remove old session
    localStorage.removeItem(key);
    // Generate new session ID
    const newId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(key, newId);
    return newId;
  } catch {
    return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  }
}

// Clear all sessions for a chatbot (for complete reset)
export function clearAllChatSessions(chatbotId: string): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`botleva_session_${chatbotId}`)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch {
    // Ignore errors if localStorage is not available
  }
}
