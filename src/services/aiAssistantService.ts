import { getAuthToken } from './api';

export interface AiResponseResult {
  text: string;
  suggestedFollowUps?: string[];
  calculatedMetrics?: {
    totalRevenue: string;
    totalOrders: number;
    netProfit: string;
    profitMargin: string;
    lowStockSkus: number;
    outOfStockSkus: number;
  };
  model?: string;
  source?: 'gemini' | 'calculated_fallback';
  conversationId?: string;
}

export interface ChatHistoryPayload {
  sender: 'user' | 'assistant';
  text: string;
}

export async function generateAssistantResponse(
  userQuery: string,
  conversationId?: string,
  history: ChatHistoryPayload[] = []
): Promise<AiResponseResult> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: userQuery,
      conversationId,
      history,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || errorData.details || `Server responded with status ${response.status}`);
  }

  const data = await response.json();
  return {
    text: data.text,
    suggestedFollowUps: data.suggestedFollowUps,
    calculatedMetrics: data.calculatedMetrics,
    model: data.model,
    source: data.source,
    conversationId: data.conversationId,
  };
}

export async function runAiDiagnostics(): Promise<any> {
  const response = await fetch('/api/ai/test');
  if (!response.ok) {
    throw new Error(`Failed to run AI test suite (${response.status})`);
  }
  return response.json();
}
