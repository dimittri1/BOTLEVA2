import { authLogin } from "./auth-login.js";
import { chatClaude } from "./chat-claude.js";
import { changePassword } from "./change-password.js";
import { extractTopics } from "./extract-topics.js";
import { generateChatbotContent } from "./generate-chatbot-content.js";
import { generateMonthlySummary } from "./generate-monthly-summary.js";
import { summarizeLogs } from "./summarize-logs.js";
import { topicConversations } from "./topic-conversations.js";

export const functionHandlers = {
  "auth-login": authLogin,
  "chat-claude": chatClaude,
  "change-password": changePassword,
  "extract-topics": extractTopics,
  "generate-chatbot-content": generateChatbotContent,
  "generate-monthly-summary": generateMonthlySummary,
  "summarize-logs": summarizeLogs,
  "topic-conversations": topicConversations,
};
