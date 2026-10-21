export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface OpenRouterResponse {
  text: string;
  model: string;
  source: 'openrouter_nvidia' | 'openai';
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export async function callOpenRouterAi(
  messages: OpenRouterMessage[],
  preferredModel: string = 'openai/gpt-4o'
): Promise<OpenRouterResponse | null> {
  const apiKey = process.env.OPENROUTER_API_KEY || process.env.NVIDIA_API_KEY;
  if (!apiKey || typeof apiKey !== 'string' || !apiKey.startsWith('sk-or-')) {
    // Only attempt OpenRouter if a valid OpenRouter API key (sk-or-...) is present
    return null;
  }

  // List of models to try in order of preference
  const candidateModels = [
    preferredModel,
    'openai/gpt-4o',
    'nvidia/nemotron-3.5-lightning:free',
    'meta-llama/llama-3.3-70b-instruct',
  ];

  for (const model of candidateModels) {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://flowseller.ai',
          'X-Title': 'FlowSeller AI Multi-Marketplace Copilot',
        },
        body: JSON.stringify({
          model,
          max_tokens: 1200,
          temperature: 0.4,
          messages,
        }),
      });

      if (!response.ok) {
        continue; // Gracefully try next model candidate or fall through
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;

      if (content && typeof content === 'string' && content.trim().length > 0) {
        const isNvidia = model.toLowerCase().includes('nvidia');
        return {
          text: content.trim(),
          model: data.model || model,
          source: isNvidia ? 'openrouter_nvidia' : 'openai',
          usage: data.usage,
        };
      }
    } catch {
      // Gracefully continue to next model
    }
  }

  return null;
}
